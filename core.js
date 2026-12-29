// Browser and Node share one parser. Only the text format crosses devices.
(() => {
  'use strict';
  const example = '[报名材料]\n报名表\n在读证明\n获奖证书?\n\n[资格复核]\n在读证明\n参赛声明';
  const unsafe = /[<>:"/\\|?*\[\]{}\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufffd]/u;
  const token = (s, max = 50) => {
    const v = s.trim().normalize('NFC');
    if (!v || v.length > max || unsafe.test(v) || /[\ud800-\udfff]/u.test(v) || v.endsWith('.')) {
      throw Error('请使用 1 至 ' + max + ' 个字符，去掉特殊符号和末尾句点。');
    }
    return v;
  };

  function decodeList(data) {
    if (data.byteLength > 16384) throw Error('清单不能超过 16 KiB，请拆成多份。');
    try {
      return new TextDecoder('utf-8', { fatal:true }).decode(data);
    } catch {
      throw Error('清单不是 UTF-8 文本，请用记事本另存为 UTF-8 编码的 .txt。');
    }
  }

  function custom(text) {
    const source = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
    if (source.length > 4096) throw Error('清单太长，请拆成不超过 4096 个字符的清单。');
    const outputs = [];
    const seen = new Set();
    let count = 0, heading = 0;
    const fail = (number, reason) => { throw Error('第 ' + number + ' 行：' + reason); };
    const finish = () => {
      if (heading && !outputs.at(-1).items.some(x => !x.optional)) {
        fail(heading, '这一组至少需要一项必交材料，名称后不要加问号。');
      }
    };
    for (const [index, raw] of source.split('\n').entries()) {
      const line = raw.trim();
      if (!line) continue;
      const number = index + 1;
      const header = /^(?:\[(.*)\]|【(.*)】|［(.*)］)$/u.exec(line);
      const readToken = value => {
        try { return token(value); } catch (e) { fail(number, e.message); }
      };
      if (header) {
        finish();
        heading = number;
        const rawTitle = (header[1] ?? header[2] ?? header[3]).trim().replace(/\.pdf$/i, '').trimEnd();
        if (/\.pdf$/i.test(rawTitle)) fail(number,'组名不需要重复的 .pdf 后缀。');
        const title = readToken(rawTitle);
        if (seen.has(title.toLowerCase())) fail(number,'每份输出文件要有不同的名称。');
        if (outputs.length === 8) fail(number,'最多设置 8 份 PDF，请拆分清单。');
        seen.add(title.toLowerCase());
        outputs.push({ title, name:'{name}-' + title + '.pdf', items:[] });
        continue;
      }
      // Full-width qualifiers belong to the material label, e.g. 证书【盖章】.
      // Removing the optional marker must not turn them into a broken heading.
      const qualifier = /(?:【[^【】]+】|［[^［］]+］)$/u.test(line);
      if (!outputs.length || /^[\[【［]/u.test(line) || (!qualifier && /[\]】］]$/u.test(line))) {
        fail(number,'请用成对的方括号写组名，例如 [报名材料]。');
      }
      const optional = /[?？]$/u.test(line);
      const label = readToken(optional ? line.slice(0,-1) : line);
      if (label.endsWith('？')) fail(number, '选填项末尾只需一个问号。');
      const key = 'local_' + label;
      const group = outputs.at(-1);
      if (group.items.some(x => x.key === key)) fail(number, '本组材料名重复，请给不同材料分别命名。');
      if (++count > 40) fail(number,'总共最多 40 项，跨组复用也要计入。');
      group.items.push({ key, label, optional });
    }
    if (!outputs.length) throw Error('请先写一组清单，例如 [报名材料]，下一行写报名表。');
    finish();
    return { id:'custom', title:'我的清单', historical:false, outputs, notes:[] };
  }

  // Export only group names and item labels, never local filenames or options.
  function serialize(rule) {
    if (rule.id !== 'custom') throw Error('历史练习不能导出为当前清单。');
    return rule.outputs.map(o => [
      '[' + o.title + ']', ...o.items.map(i => i.label + (i.optional ? '?' : ''))
    ].join('\n')).join('\n\n');
  }

  // Only interpret this app's suggested names, including a browser copy number.
  // A code in any other filename may mean something unrelated.
  function fileListCode(name) {
    const match = /^交齐了-空白清单-(?:请用rc\.2或新版-)?([0-9a-f]{5}-[0-9a-f]{5})(?: ?\(\d+\))?\.txt$/i.exec(name);
    return match ? match[1].toUpperCase() : '';
  }

  // A human comparison aid, never an assertion of authenticity or recency.
  async function listCode(rule, subtle = globalThis.crypto?.subtle) {
    const text = serialize(rule);
    if (!subtle) return '';
    try {
      const digest = await subtle.digest('SHA-256', new TextEncoder().encode(text));
      const hex = Array.from(new Uint8Array(digest,0,5), b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
      return hex.slice(0,5)+'-'+hex.slice(5);
    } catch {
      return ''; // Some local-file contexts do not support Web Crypto.
    }
  }

  // Compare the relative order of surviving entries only. Adding a proof at
  // the start must not make every later item appear to have been reordered.
  function orderChanged(before, after) {
    const oldOrder = before.filter(item=>after.includes(item));
    return after.filter(item=>before.includes(item)).some((item,i)=>item !== oldOrder[i]);
  }

  // A single selected file is included at every occurrence of its key.
  // Describe mixed requirements without changing the exported blank list.
  function sharedRequirement(field) {
    if (field.optional || !field.optionalGroups.length) return '';
    const required = field.groups.filter(g=>!field.optionalGroups.includes(g));
    return '「'+field.label+'」在「'+required.join('」「')+'」必交，在「'+
      field.optionalGroups.join('」「')+'」虽为选填，也会同步加入。';
  }

  function changes(previous, next) {
    const byKey = items=>new Map(items.map(item=>[item.key,item]));
    const before = byKey(fields([previous],{})), after = byKey(fields([next],{}));
    const addedRequired = [], promoted = [], removed = [], reordered = [], details = [];
    const alsoIncluded = [], nowOptional = [], reminders = [];
    for (const field of after.values()) {
      const {key,label,optional,optionalGroups} = field;
      const old = before.get(key);
      if (optional) {
        if (old && !old.optional) nowOptional.push(label);
        continue;
      }
      if (!old) addedRequired.push(label);
      else if (old.optional) promoted.push(label);
      if (optionalGroups.some(g=>!old || old.optional || !old.optionalGroups.includes(g))) {
        alsoIncluded.push(label);
        reminders.push(sharedRequirement(field));
      }
    }
    for (const {key,label} of before.values()) if (!after.has(key)) removed.push(label);
    const oldGroups = new Map(previous.outputs.map(group=>[group.title,group]));
    const titles = next.outputs.map(group=>group.title);
    if (orderChanged([...oldGroups.keys()],titles)) details.push('分组顺序调整为 '+titles.join(' → '));
    for (const {title,items} of next.outputs) {
      const labels = items.map(item=>item.label + (!item.optional ? '' :
        after.get(item.key).optional ? '（可选）' : '（选填，同步加入）')).join(' → ');
      if (!oldGroups.has(title)) {
        details.push('新增分组「'+title+'」 · '+labels);
        continue;
      }
      const oldItems = byKey(oldGroups.get(title).items), newItems = byKey(items);
      const edits = [];
      for (const {key,label,optional} of items) {
        const prior = oldItems.get(key);
        const kind = optional ? '可选' : '必交';
        if (!prior) edits.push('新增「'+label+'」'+kind);
        else if (prior.optional !== optional) edits.push('改为'+kind+'「'+label+'」');
      }
      for (const {key,label} of oldItems.values()) if (!newItems.has(key)) edits.push('移除「'+label+'」');
      if (edits.length) details.push(title+' · '+edits.join('，'));
      if (orderChanged([...oldItems.keys()],[...newItems.keys()])) {
        reordered.push(title);
        details.push(title+' · 顺序调整为 '+labels);
      }
    }
    // The summary can collapse long lists to a count. Keep the members
    // visible even when removing an entire group is the only edit.
    for (const [title,group] of oldGroups) if (!titles.includes(title)) {
      const members = group.items.map(({key,label})=>{
        const current = after.get(key);
        if (!current) return label+'（未列出）';
        if (!current.optional) return label+'（其他组仍必交）';
        return label+(before.get(key).optional ? '（仍可选）' : '（现可不选）');
      });
      details.push('移除分组「'+title+'」 · '+members.join('、'));
    }
    details.push(...reminders);
    return {addedRequired,promoted,removed,reordered,alsoIncluded,nowOptional,details};
  }

  function fields(rules, options) {
    const unique = new Map();
    for (const r of rules) for (const o of r.outputs) for (const entry of o.items) {
      if (entry.when && !options[entry.when]) continue;
      const f = unique.get(entry.key) || { ...entry, optional:true, hints:[], owners:[], groups:[], optionalGroups:[] };
      f.optional = f.optional && !!entry.optional;
      if (!f.owners.includes(r.id)) f.owners.push(r.id);
      if (entry.hint && !f.hints.includes(entry.hint)) f.hints.push(entry.hint);
      if (o.title) f.groups.push(o.title);
      if (o.title && entry.optional) f.optionalGroups.push(o.title);
      unique.set(entry.key, f);
    }
    return Array.from(unique.values());
  }

  // A redacted copy can be required to keep some names. Treat this heading
  // separately from a blind review and from descriptions of the process.
  function redactedHeading(title) {
    const label = title.normalize('NFKC').replace(/\s+/gu,'').replace(/[_‐‑‒–—]/gu,'-');
    if (!label.includes('脱敏版')) return false;
    if (/^脱敏版-.+$/u.test(label)) return true;
    // A suffix such as （保留学生姓名） can follow a numbered report too.
    const end = /^(.*?)(?:\(脱敏版\)|【脱敏版】|脱敏版)(?:\([^()]+\)|【[^【】]+】)?$/u.exec(label);
    if (!end) return false;
    const before = end[1].replace(/-+$/u,'');
    return !/(?:非|未|无|不|免|勿|严禁|禁止)(?:需|须|要|用|必|得|可|要求)?(?:提供|提交|使用|上传|交)?$/u.test(before)
      && !/(?:与|和|及|或|、|脱敏版)$/u.test(before);
  }

  // A sequence number or a reordering can move a known prefix into the
  // middle or end. Compare literal pieces, not arbitrary substrings.
  function retainsPrefix(value, base, title) {
    for (let i=value.indexOf(base); i>=0; i=value.indexOf(base,i+1)) {
      if (i && !/[\s\p{P}\p{S}]$/u.test(value.slice(0,i))) continue;
      const rest = value.slice(i+base.length);
      if (!rest || /^[\s\p{P}\p{S}]/u.test(rest) || rest===title) return true;
    }
    return false;
  }

  // A cue from explicit group headings, never a claim about PDF contents.
  // Preview all possible matches. At download time intersect only selected ranges.
  function identityReview(rule, results, prefix = '') {
    if (rule.id !== 'custom') return null;
    const anonymous = [], redacted = [], review = [];
    const firstKind = new Map(), shared = new Set();
    rule.outputs.forEach(({title},i) => {
      // Strip only the negated term. “匿名版（请勿署名）” is still anonymous.
      const t = title.normalize('NFKC').toLowerCase().replace(/[_‐‑‒–—-]/gu,' ')
        .replace(/(?:非|不|免|无|未|勿|严禁|无需|去掉|隐去|取消|不含|不要|不用|不得|不可|不要求)\s*(?:实名|具名|署名|匿名|盲审|盲评)/gu,' ')
        .replace(/\b(?:non|not)\s*(?:anonymous|anonymi[sz]ed|blind(?:ed)?|named|identified)\b/g,' ')
        .replace(/\bde\s*identified\b/g,'anonymous');
      const blind = /匿名|盲审|盲评|\b(?:anonymous|anonymi[sz]ed|blinded|blind\s+review)\b/u.test(t);
      const named = /实名|具名|署名|\b(?:named|identified)\b/u.test(t);
      const kind = blind && !named ? 'anonymous' : redactedHeading(title) ? 'redacted' : 'other';
      if (kind==='anonymous') anonymous.push(i);
      if (kind==='redacted') redacted.push(i);
      if (kind!=='other') review.push(i);
      // Sharing across any two different kinds needs a check. In particular,
      // an anonymous group and a redacted group can have different rules.
      for (const {key} of results ? results[i].ranges : rule.outputs[i].items) {
        if (!firstKind.has(key)) firstKind.set(key,kind);
        else if (firstKind.get(key)!==kind) shared.add(key);
      }
    });
    if (!review.length) return null;
    const comparable = text => text.normalize('NFKC').toLowerCase();
    const base = comparable(prefix.trim());
    const prefixed = results && base ? review.filter(i => {
      const value = comparable(results[i].name.replace(/\.pdf$/i,''));
      return retainsPrefix(value,base,comparable(rule.outputs[i].title));
    }) : [];
    return {anonymous,redacted,shared:[...shared],prefixed};
  }

  function filenames(rule, info) {
    const names = new Set();
    return rule.outputs.map((o, index) => {
      let name;
      if (!rule.historical && info.filenames) {
        const base = (info.filenames[index] || '').trim().replace(/\.pdf$/i, '').trimEnd();
        if (!base) throw Error('请填写第 ' + (index + 1) + ' 份文件的名称。');
        if (/\.pdf$/i.test(base)) throw Error('请去掉重复的 .pdf 后缀。');
        name = token(base, 110) + '.pdf';
      } else {
        name = o.name.replace(/\{(name|major)\}/g, (_, k) => token(info[k] || ''));
      }
      if (/^(?:con|aux|prn|nul|(?:com|lpt)[1-9¹²³]) *\./i.test(name)) {
        throw Error('这是系统保留的文件名，请换一个名称。');
      }
      if (new TextEncoder().encode(name).length > 255) {
        throw Error('第 ' + (index + 1) + ' 份文件名过长，请缩短前缀或名称。');
      }
      if (names.has(name.toLowerCase())) throw Error('文件名重复，请给每份 PDF 分别命名。');
      names.add(name.toLowerCase());
      return name;
    });
  }

  function plan(rule, info, files) {
    const names = filenames(rule, info);
    const missing = new Set();
    const outputs = rule.outputs.map((o, index) => {
      const keys = [];
      for (const x of o.items) {
        if (x.when && !info[x.when]) continue;
        if (files.has(x.key)) keys.push(x.key);
        else if (!x.optional) missing.add(x.label);
      }
      return { name:names[index], keys };
    });
    const subject = (rule.subject || '').replace(/\{(name|major)\}/g, (_,k) => token(info[k] || ''));
    return { missing:[...missing], outputs:missing.size ? [] : outputs, subject };
  }

  globalThis.JQL = { example, custom, fields, filenames, plan, serialize, decodeList, changes, listCode, fileListCode, sharedRequirement, identityReview };
})();
