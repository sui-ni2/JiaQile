// Local, read-only assembly. The caller supplies pdf-lib and a plan with final filenames.
(function (root) {
  'use strict';

  const MiB = 1024 * 1024;
  const practiceMarker = 'JiaQile practice only v1';
  const pilotProducer = 'JiaQile synthetic pilot input v1';
  class MaterialError extends Error {}
  const reject = (message, key) => {
    const error = new MaterialError(message);
    if (typeof key === 'string') error.materialKey = key;
    throw error;
  };

  function checkFilename(name) {
    if (typeof name !== 'string' || !/^.+\.pdf$/i.test(name) ||
        /[\\/:*?"<>|\x00-\x1f\x7f-\x9f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufffd]/u.test(name) ||
        /^(?:con|aux|prn|nul|(?:com|lpt)[1-9¹²³]) *\./i.test(name)) {
      reject('输出文件名无效，请检查文件名前缀和组名。');
    }
    if (new TextEncoder().encode(name).length > 255) {
      reject('输出文件名过长，请缩短文件名前缀或组名。');
    }
  }

  // Validate all assignments before reading any bytes. Count reuse towards the
  // workload, but allow the same document in different destinations.
  function prepare(plan, files) {
    if (!Array.isArray(plan) || !plan.length || !files || typeof files.get !== 'function') {
      reject('请先选择要导出的材料。');
    }
    const names = new Set();
    const lastUse = new Map();
    let count = 0, total = 0;
    const jobs = plan.map((item, index) => {
      const { name, keys } = item || {};
      checkFilename(name);
      const normalized = name.normalize().toLowerCase();
      if (names.has(normalized)) reject('输出文件重名，请检查材料清单。');
      names.add(normalized);
      if (!Array.isArray(keys) || !keys.length) reject('“' + name + '”没有可合并的材料。');
      const seen = new Set();
      const inputs = keys.map(key => {
        const file = files.get(key);
        if (!file || typeof file.arrayBuffer !== 'function') reject('“' + name + '”缺少材料，请补齐后再导出。', key);
        if (seen.has(file)) reject('“' + file.name + '”在同一份输出中重复使用，请核对材料。', key);
        seen.add(file);
        if (!Number.isSafeInteger(file.size) || file.size < 1) reject('“' + file.name + '”为空或无法读取。', key);
        if (file.size > 30 * MiB) reject('“' + file.name + '”超过单份 30 MiB 的限制。', key);
        total += file.size;
        if (++count > 40 || total > 80 * MiB) reject('每次最多合并 40 份材料，总大小不超过 80 MiB。', key);
        lastUse.set(file, index);
        return { key, file };
      });
      return { name, inputs };
    });
    return { jobs, lastUse };
  }

  // pdf-lib can recover truncated files. For submissions, fail closed instead.
  function checkEnvelope(data, size) {
    const header = String.fromCharCode(...data.subarray(0, 10));
    const tail = String.fromCharCode(...data.subarray(-1024));
    const end = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(tail);
    if (data.length !== size || !/^%PDF-(?:1\.[0-7]|2\.0)\s/.test(header) ||
        !end || Number(end[1]) < 1 || Number(end[1]) >= size) {
      reject('不是完整的 PDF，可能已损坏或下载不完整。');
    }
  }

  // Inspect indirect objects and nested direct dictionaries, including
  // compressed objects. Do not call getForm(), which can create a form.
  function checkFeatures(doc, lib) {
    const { PDFName, PDFArray, PDFDict, PDFStream } = lib;
    const pending = doc.context.enumerateIndirectObjects().map(pair => pair[1]);
    const seen = new Set();
    let interactive = false;
    while (pending.length) {
      const obj = pending.pop();
      if (!obj || seen.has(obj)) continue;
      if (obj instanceof PDFStream) {
        pending.push(obj.dict);
      } else if (obj instanceof PDFArray) {
        seen.add(obj);
        for (let i = 0; i < obj.size(); i++) pending.push(obj.get(i));
      } else if (obj instanceof PDFDict) {
        seen.add(obj);
        const has = key => obj.has(PDFName.of(key));
        const tag = key => {
          const value = obj.lookup(PDFName.of(key));
          return value instanceof PDFName ? value.decodeText() : '';
        };
        const type = tag('Type'), subtype = tag('Subtype');
        const signed = has('SigFlags') && obj.lookup(PDFName.of('SigFlags'))?.asNumber?.() !== 0;
        if (signed || has('ByteRange') || type === 'Sig' || type === 'DocTimeStamp' || tag('FT') === 'Sig') {
          reject('包含数字签名标记或签名栏，重新合并可能导致签名失效。请保留原件并核对提交要求。');
        }
        // A flattened page can retain an AcroForm with an explicitly empty
        // Fields array. Widgets, XFA, signatures and unresolved fields still fail.
        if (has('AcroForm')) {
          const form = obj.lookup(PDFName.of('AcroForm'));
          const fields = form instanceof PDFDict && form.lookup(PDFName.of('Fields'));
          if (!(fields instanceof PDFArray) || fields.size() !== 0) interactive = true;
        }
        if (has('XFA') || subtype === 'Widget') interactive = true;
        if (has('EmbeddedFiles') || has('Collection') || type === 'EmbeddedFile' ||
            subtype === 'FileAttachment' || (type === 'Filespec' && has('EF')) ||
            (has('AA') && ['Page', 'Catalog', 'Annot'].includes(type)) ||
            ['JavaScript', 'Launch', 'SubmitForm', 'ImportData'].includes(tag('S'))) {
          reject('包含附件或交互动作，无法作为普通页面合并。');
        }
        for (const [, value] of obj.entries()) pending.push(value);
      }
    }
    if (interactive) reject('包含交互表单，请核对填写内容并另存为普通 PDF。');
  }

  // A PDF rectangle can start at either of two opposite corners. Normalize for
  // the overlap check only, leaving both rectangles unmodified in the PDF.
  function bounds({ x, y, width, height }) {
    const x2 = x + width, y2 = y + height;
    if (![x, y, x2, y2].every(Number.isFinite) || x === x2 || y === y2) return null;
    return { left: Math.min(x, x2), right: Math.max(x, x2), bottom: Math.min(y, y2), top: Math.max(y, y2) };
  }

  function checkPages(doc, lib) {
    const count = doc.catalog.Pages().Count().asNumber();
    if (count > 300) reject('每次最多合并 300 页。');
    const pages = doc.getPages();
    if (!pages.length || count !== pages.length) reject('没有有效页面或页数不一致。');
    for (const page of pages) {
      const media = bounds(page.getMediaBox());
      if (!media) reject('页面尺寸无效。');
      const crop = bounds(page.getCropBox());
      if (!crop || crop.left >= media.right || crop.right <= media.left ||
          crop.bottom >= media.top || crop.top <= media.bottom) {
        reject('页面裁切后没有可见区域，请检查原件。');
      }
      if (!page.node.has(lib.PDFName.of('Contents'))) continue;
      const contents = page.node.Contents();
      if (contents instanceof lib.PDFArray) {
        for (let i = 0; i < contents.size(); i++) contents.lookup(i, lib.PDFStream);
      } else if (!(contents instanceof lib.PDFStream)) reject('页面内容缺失或已损坏。');
    }
    return count;
  }

  function sameBytes(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  // Compare exact bytes across distinct labels, including renamed copies.
  // Keep a candidate only while a different, unread key has the same size.
  // Single-use sizes and intended reuse of one checklist key cost no extra read.
  function compareLabels(jobs) {
    const sizes = new Map();
    for (const job of jobs) for (const {key,file} of job.inputs) {
      if (!sizes.has(file.size)) sizes.set(file.size,{unread:new Set(),seen:[]});
      sizes.get(file.size).unread.add(key);
    }
    return (key,data) => {
      const bucket = sizes.get(data.length);
      if (!bucket?.unread.delete(key)) return null;
      const match = bucket.seen.find(entry=>sameBytes(entry.data,data));
      if (!bucket.unread.size) sizes.delete(data.length);
      else if (!match) bucket.seen.push({key,data});
      return match ? [match.key,key] : null;
    };
  }

  async function inspectMaterial(data, lib) {
    const source = await lib.PDFDocument.load(data, {
      updateMetadata: false, ignoreEncryption: false, throwOnInvalidObject: true
    });
    if (source.isEncrypted) reject('文件已加密，请提供未加密的 PDF。');
    if (source.getProducer() === practiceMarker) {
      reject('这是交齐了生成的练习文件，请选择正式原件。');
    }
    checkFeatures(source, lib);
    return { data, source, count: checkPages(source, lib), pilot:source.getProducer() === pilotProducer };
  }

  function removeDanglingAnnotations(page, lib) {
    // Some flatteners remove a widget but leave its old reference on the
    // page. Only clean missing targets on the copy, preserving real notes.
    const annotations = page.node.Annots();
    if (!annotations) return;
    for (let i = annotations.size() - 1; i >= 0; i--) {
      if (annotations.get(i) instanceof lib.PDFRef && !annotations.lookup(i)) annotations.remove(i);
    }
  }

  async function assemble(plan, files, { practice = false, signal, onProgress } = {}) {
    const checkpoint = () => {
      if (signal?.aborted) throw new DOMException('已取消本次合并。','AbortError');
    };
    checkpoint();
    const { jobs, lastUse } = prepare(plan, files);
    const compare = compareLabels(jobs);
    const lib = root.PDFLib;
    if (!lib || !lib.PDFDocument) reject('PDF 组件未加载，请检查离线文件是否齐全。');
    const results = [];
    const total = jobs.reduce((sum,job) => sum + job.inputs.length,0);
    let done = 0;
    onProgress?.(done,total);
    // Reuse a single snapshot only until the last destination in this batch.
    const shared = new Map();
    let totalPages = 0, pilot;
    for (const [index, { name, inputs }] of jobs.entries()) {
      checkpoint();
      const output = await lib.PDFDocument.create({ updateMetadata: false });
      if (practice) output.setProducer(practiceMarker);
      const previous = [], ranges = [], sameInputs = [];
      for (const { key, file } of inputs) {
        // Let the browser paint progress and handle cancellation between files.
        if (onProgress) await new Promise(resolve => setTimeout(resolve,0));
        checkpoint();
        try {
          const cached = shared.get(file);
          const data = cached?.data ?? new Uint8Array(await file.arrayBuffer());
          checkpoint();
          if (!cached) checkEnvelope(data, file.size);
          const same = previous.find(p => sameBytes(p.data, data));
          if (same) reject('与“' + same.name + '”内容重复，请核对材料。');
          const pair = compare(key,data);
          if (pair) sameInputs.push(pair);
          // Distinct sizes cannot be byte-for-byte duplicates.
          if (inputs.some(i => i.file !== file && i.file.size === data.length)) {
            previous.push({ name: file.name, data });
          }
          const material = cached || await inspectMaterial(data, lib);
          checkpoint();
          if (pilot !== undefined && pilot !== material.pilot) {
            reject('不能混合交齐了试用包和其他材料，请分开使用。');
          }
          pilot = material.pilot;
          if (lastUse.get(file) > index) shared.set(file, material);
          else shared.delete(file);
          const { source, count } = material;
          totalPages += count;
          if (totalPages > 300) reject('每次最多合并 300 页。');
          const start = output.getPageCount() + 1;
          const copied = await output.copyPages(source, source.getPageIndices());
          checkpoint();
          for (const page of copied) {
            removeDanglingAnnotations(page, lib);
            output.addPage(page);
          }
          ranges.push({ key, start, end: output.getPageCount() });
        } catch (error) {
          checkpoint();
          let reason = '无法读取，文件可能已损坏或格式不支持。请检查原件。';
          if (error instanceof MaterialError) reason = error.message;
          // pdf-lib 1.17 also emits a plain Error in transpiled builds.
          else if (/is encrypted/i.test(error?.message)) reason = '文件已加密，请提供未加密的 PDF。';
          else if (['NotFoundError', 'NotReadableError', 'AbortError'].includes(error?.name)) {
            reason = '无法读取，文件可能已移动或被修改。请重新选择原件。';
          }
          reject('“' + file.name + '”' + reason, key);
        }
        onProgress?.(++done,total);
      }
      checkpoint();
      try {
        if (pilot) output.setProducer(practiceMarker);
        const bytes = await output.save({ addDefaultPage: false, updateFieldAppearances: false });
        checkpoint();
        results.push({ name, bytes, pages: output.getPageCount(), ranges, sameInputs, practice:practice || pilot });
      } catch {
        checkpoint();
        reject('“' + name + '”生成失败，请检查材料或减小文件大小。');
      }
    }
    return results;
  }

  root.JQL_PDF = { assemble, pilotProducer };
})(globalThis);
