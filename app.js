(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const make = (tag, content, className) => {
    const element = document.createElement(tag);
    if (content) element.textContent = content;
    if (className) element.className = className;
    return element;
  };
  const icon = name => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','icon');
    const use = document.createElementNS(ns,'use');
    use.setAttribute('href','#i-' + name);
    svg.append(use);
    return svg;
  };
  if (!globalThis.PDFLib?.PDFDocument || !globalThis.JQL || !globalThis.JQL_PDF?.assemble ||
      !globalThis.JQL_RULES || !globalThis.TextDecoder || !$('share').showModal) return;

  const files = new Map();
  const samples = new WeakSet();
  const controls = new Map();
  const failedChanges = new Set();
  const urls = [];
  const nameInputs = [];
  const manualNames = new Map();
  let historyMode = false, individual = false, editing = false;
  let simulation = false, localDraft = false;
  let draft = JQL.example;
  let rules = [JQL.custom(draft)];
  let plans = [], revision = 0, pendingList = '';
  let activeBuild = null;
  const info = () => ({
    name: historyMode ? '模拟同学' : $('name').value.trim(),
    major:'企业管理', exception:$('exception').checked, phd:$('phd').checked,
    filenames: individual ? nameInputs.map(n => n.value) : undefined
  });
  const fields = () => JQL.fields(rules, info());
  const size = n => n < 1024 ? n + ' B' :
    n < 1048576 ? (n / 1024).toFixed(1) + ' KiB' : (n / 1048576).toFixed(2) + ' MiB';
  const hasLocal = () => [...files.values()].some(f => !samples.has(f));
  function announce(message) {
    $('alert').textContent = message;
    if (message) $('alert').focus();
  }
  function inform(message, focus = false) {
    $('message').textContent = message;
    if (focus) $('message').focus();
  }
  // Every material, checklist, naming or mode change invalidates all products.
  // Pending async operations may only publish results for their own revision.
  function invalidate() {
    revision++;
    activeBuild?.abort();
    activeBuild = null;
    $('cancelBuild').hidden = true;
    for (const url of urls) URL.revokeObjectURL(url);
    urls.length = 0;
    $('links').replaceChildren();
    $('goArea').hidden = false;
    $('status').hidden = false;
    $('go').disabled = true;
    $('alert').textContent = '';
    $('message').textContent = '';
    $('nameError').textContent = '';
    $('resultTitle').textContent = '核对与生成';
    plans = [];
  }

  function renderRule(rule, data, names) {
    const panel = make('div', '', 'result');
    const plan = JQL.plan(rule, data, files);
    plans.push(...plan.outputs);
    if (rule.historical) {
      panel.append(make('h3',rule.title));
      panel.append(make('p',plan.missing.length ? '还缺 ' + plan.missing.length + ' 项 · ' + plan.missing.join('、') :
        '必交项已选齐','history-state'));
    }
    rule.outputs.forEach((output,index) => {
      const group = make('div', '', 'group');
      const title = make('div', '', 'group-title');
      title.append(icon('file'), make('b', names[index]));
      const order = make('div', '', 'order');
      for (const item of output.items) {
        if (item.when && !data[item.when]) continue;
        if (order.children.length) order.append(make('span',' → ','arrow'));
        const selected = files.has(item.key);
        order.append(make('span',item.label + (!selected && item.optional ? '（跳过）' : ''),
          selected ? 'included' : 'pending'));
      }
      group.append(title,order);
      panel.append(group);
    });
    if (rule.historical) {
      panel.append(make('p','参考邮件主题　' + plan.subject));
      const notes = make('details');
      const source = make('a','核对学校原通知 ↗');
      source.href = rule.source;
      source.target = '_blank';
      source.rel = 'noreferrer noopener';
      notes.append(make('summary','已过期 · 人工核对项和来源'));
      for (const note of rule.notes) notes.append(make('p',note));
      notes.append(source);
      panel.append(notes);
    }
    $('status').append(panel);
  }

  function update() {
    invalidate();
    const selected = [...files.values()];
    const mock = selected.filter(f => samples.has(f)).length;
    if (!mock && simulation) {
      // Do not carry a sample identity into a real batch, even after replacements.
      simulation = false;
      $('name').value = '';
      manualNames.clear();
      namingMode(false);
    }
    const data = info();
    const required = fields().filter(item => !item.optional);
    const missing = required.filter(item => !files.has(item.key));
    const count = rules.reduce((n, rule) => n + rule.outputs.length, 0);
    $('status').replaceChildren();
    $('progress').textContent = '必交 ' + (required.length - missing.length) + ' / ' + required.length;
    $('outputCount').textContent = count + ' 份 PDF';
    $('sampleNote').hidden = !mock;
    $('go').textContent = '生成 ' + count + ' 份 PDF';
    $('name').setAttribute('aria-invalid','false');
    const hint = $('hint');
    if (editing) {
      hint.textContent = '请先应用清单或取消编辑。';
      return;
    }
    const hasName = individual || !!data.name;
    if (!hasName) data.name = '前缀';
    try {
      for (const rule of rules) renderRule(rule, data, JQL.filenames(rule, data));
    } catch (error) {
      $('nameError').textContent = error.message;
      if (!individual) $('name').setAttribute('aria-invalid','true');
      hint.textContent = '请先检查文件名。';
      return;
    }
    if (mock && mock !== selected.length) {
      hint.textContent = '不能混合模拟和自选材料，请清空或替换所有模拟件。';
      return;
    }
    if (failedChanges.size) {
      hint.textContent = '有材料未能更换，请重新选择或明确移除后再生成。';
      return;
    }
    const bytes = plans.reduce((sum,p) => sum + p.keys.reduce((n,k) => n + files.get(k).size,0),0);
    if (bytes > 80 * 1024 * 1024) {
      hint.textContent = '计入复用后共 ' + size(bytes) + '，超过 80 MiB。请减小文件或拆分清单。';
      return;
    }
    if (plans.length) $('go').textContent = '生成 ' + plans.length + ' 份 PDF';
    if (!plans.length) {
      hint.textContent = '还需选择 ' + missing.length + ' 项必交材料' + (hasName ? '。' : '，并填写前缀。');
    } else if (!hasName) hint.textContent = '材料已选齐，请填写文件名前缀。';
    else if (plans.length !== count) hint.textContent = '只生成已选齐的学校材料，缺件的学校将跳过。';
    else hint.textContent = mock ? '模拟练习 · 请勿提交' : '已选齐，请核对文件名和材料顺序。';
    $('go').disabled = !hasName || !plans.length;
  }

  function choose(item, incoming) {
    if (!incoming.length || editing) return;
    const file = incoming[0];
    if (incoming.length !== 1 || !/\.pdf$/i.test(file.name) ||
        !file.size || file.size > 30 * 1024 * 1024) {
      const existing = files.has(item.key);
      if (existing) failedChanges.add(item.key);
      render();
      announce('「' + item.label + '」' + (existing ? '未能更换，保留原选择。' : '未添加。') +
        '每项请选择一个非空、不超过 30 MiB 的 PDF。');
      return;
    }
    failedChanges.delete(item.key);
    files.set(item.key,file);
    render(item.key);
  }

  function render(focusKey) {
    const list = $('list');
    list.replaceChildren();
    controls.clear();
    let index = 0;
    for (const item of fields()) {
      const selected = files.get(item.key);
      const row = make('div','',selected ? 'row selected' : 'row');
      const desc = make('div','','description');
      index++;
      const num = make('span',selected ? '' : String(index).padStart(2,'0'),'number');
      if (selected) num.append(icon('check'));
      num.setAttribute('aria-hidden','true');
      const details = make('div','','label');
      details.append(make('strong',item.label));
      if (item.optional) details.append(make('span','可选','badge optional'));
      if (historyMode) {
        const owner = item.owners.length > 1 ? '两校共用' : {swufe:'西财',guet:'桂电'}[item.owners[0]];
        details.append(make('span',owner,'badge'));
      } else if (item.groups.length > 1) {
        details.append(make('span',item.groups.length + ' 份共用','badge shared'));
      }
      if (!historyMode && rules[0].outputs.length > 1) {
        const describe = group => !item.optional && item.optionalGroups.includes(group) ? group + '（可选，同步加入）' : group;
        details.append(make('p',item.groups.map(describe).join(' · ')));
      }
      if (item.hints.length) details.append(make('p',item.hints.join(' ')));
      desc.append(num,details);
      const fileBox = make('div','','file');
      const input = make('input');
      input.type = 'file';
      input.accept = 'application/pdf,.pdf';
      input.hidden = true;
      input.autocomplete = 'off';
      const button = make('button','','pick');
      if (!selected) button.append(icon('plus'));
      button.append(make('span',selected ? '更换' : '选择 PDF'));
      button.setAttribute('aria-label',item.label + (selected ? ' · 更换 PDF' : ' · 选择 PDF'));
      button.onclick = () => input.click();
      input.onchange = () => choose(item,input.files);
      controls.set(item.key,button);
      fileBox.append(input,button);
      if (selected) {
        const filename = make('p',selected.name + ' · ' + size(selected.size),'file-name');
        filename.dir = 'auto';
        details.append(filename);
        if (failedChanges.has(item.key)) details.append(make('p','未能更换，请重选或移除。','error'));
        const remove = make('button','','remove');
        remove.title = '移除';
        remove.append(icon('x'));
        remove.setAttribute('aria-label','移除' + item.label);
        remove.onclick = () => { files.delete(item.key); failedChanges.delete(item.key); render(item.key); };
        fileBox.append(remove);
      }
      row.ondragover = event => {
        event.preventDefault();
        if (!editing) row.classList.add('dragging');
      };
      row.ondragleave = () => row.classList.remove('dragging');
      row.ondrop = event => {
        event.preventDefault();
        row.classList.remove('dragging');
        choose(item,event.dataTransfer.files);
      };
      row.append(desc,fileBox);
      list.append(row);
    }
    update();
    if (focusKey) controls.get(focusKey)?.focus({preventScroll:true});
  }
  // A drop outside a row must not navigate away and discard the user's work.
  document.addEventListener('dragover',event => event.preventDefault());
  document.addEventListener('drop',event => event.preventDefault());

  function namingMode(split) {
    individual = split;
    $('name').hidden = $('nameLabel').hidden = split;
    $('names').hidden = !split;
    $('rename').textContent = split ? '改用统一前缀' : '逐份命名';
    $('names').replaceChildren();
    nameInputs.length = 0;
    if (!split) return;
    const prefix = $('name').value.trim();
    rules[0].outputs.forEach(({title}, index) => {
      const input = make('input');
      input.type = 'text';
      input.id = 'filename-' + index;
      input.maxLength = 114;
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.value = manualNames.get(index) ?? (prefix ? prefix + '-' + title : title);
      input.oninput = () => { manualNames.set(index,input.value); update(); };
      const label = make('label','第 ' + (index + 1) + ' 份 · ' + title + '（自动加 .pdf）');
      label.htmlFor = input.id;
      nameInputs.push(input);
      $('names').append(label,input);
    });
  }
  function clearSelections() {
    files.clear();
    failedChanges.clear();
    manualNames.clear();
    simulation = false;
    $('name').value = '';
    $('exception').checked = $('phd').checked = false;
    namingMode(false);
  }
  function editMode(open) {
    editing = open;
    $('editor').hidden = !open;
    $('actions').hidden = open;
    $('editError').textContent = '';
    $('text').value = draft;
    $('list').inert = $('naming').inert = open;
    $('fill').disabled = open;
    $('text').setAttribute('aria-invalid','false');
  }
  function confirmDiscard() {
    const changed = editing && $('text').value !== draft;
    if (!changed && !hasLocal()) return true;
    const what = [changed && '未应用的清单文字',hasLocal() && '已选的材料'].filter(Boolean).join('和');
    return confirm('将清除' + what + '，不会删除原件。继续吗？');
  }
  function switchMode(hist) {
    if (historyMode === hist || !confirmDiscard()) return;
    historyMode = hist;
    clearSelections();
    editMode(false);
    $('history').hidden = !hist;
    $('origin').hidden = $('actions').hidden = $('naming').hidden = hist;
    $('headline').textContent = hist ? '两校历史练习' : '按清单整理 PDF';
    $('subtitle').textContent = hist ? '比较两份过期通知的材料顺序与条件要求。' :
      '同一份材料只选一次，按清单顺序生成多份文件。';
    $('custom').setAttribute('aria-pressed',String(!hist));
    $('schools').setAttribute('aria-pressed',String(hist));
    rules = hist ? JQL_RULES : [JQL.custom(draft)];
    render();
  }

  function applyList(text, imported) {
    const next = JQL.custom(text);
    const normalized = JQL.serialize(next);
    const changed = normalized !== draft;
    if (changed && (hasLocal() || (imported && localDraft))) {
      const loss = [imported && localDraft && '尚未下载的自制清单',hasLocal() && '已选材料和命名'].filter(Boolean);
      if (!confirm('将替换' + loss.join('和') + '，不会删除原件。继续吗？')) {
        update();
        return;
      }
    }
    if (changed) {
      clearSelections();
      localDraft = !imported && normalized !== JQL.example;
    }
    draft = normalized;
    rules = [next];
    editMode(false);
    $('origin').textContent = imported ? '已导入' : draft === JQL.example ? '参赛示例' : '自定义';
    render();
    $('edit').focus({preventScroll:true});
  }
  $('custom').onclick = () => switchMode(false);
  $('schools').onclick = () => switchMode(true);
  $('name').oninput = update;
  $('rename').onclick = () => {
    namingMode(!individual);
    update();
    (nameInputs[0] || $('name')).focus();
  };
  $('exception').onchange = $('phd').onchange = () => {
    const keep = new Set(fields().map(x => x.key));
    for (const key of files.keys()) if (!keep.has(key)) {
      files.delete(key);
      failedChanges.delete(key);
    }
    render();
  };
  $('edit').onclick = () => {
    editMode(true);
    update();
    $('text').focus();
  };
  $('cancelEdit').onclick = () => {
    editMode(false);
    update();
    $('edit').focus();
  };
  $('text').oninput = () => {
    $('editError').textContent = '';
    $('text').setAttribute('aria-invalid','false');
    update();
  };
  $('example').onclick = () => {
    if ($('text').value !== draft && $('text').value !== JQL.example &&
        !confirm('要用参赛示例替换尚未应用的文字吗？')) return;
    $('text').value = JQL.example;
    $('text').oninput();
    $('text').focus();
  };
  $('apply').onclick = () => {
    try {
      applyList($('text').value,false);
    } catch (error) {
      $('editError').textContent = error.message;
      $('text').setAttribute('aria-invalid','true');
      $('text').focus();
      const match = /^第 (\d+) 行/.exec(error.message);
      if (match) {
        const lines = $('text').value.split('\n');
        const index = Number(match[1]) - 1;
        const start = lines.slice(0,index).reduce((n,line) => n + line.length + 1,0);
        $('text').setSelectionRange(start,start + lines[index].length);
      }
    }
  };
  $('save').onclick = () => {
    pendingList = JQL.serialize(rules[0]);
    $('shareText').textContent = pendingList;
    $('share').showModal();
  };
  $('downloadList').onclick = () => {
    if (!pendingList) return;
    const link = make('a');
    const url = URL.createObjectURL(new Blob([pendingList],{type:'text/plain;charset=utf-8'}));
    link.href = url;
    link.download = '交齐了-空白清单.txt';
    link.click();
    localDraft = false;
    setTimeout(() => URL.revokeObjectURL(url),30000);
    $('share').close();
  };
  $('share').onclose = () => {
    pendingList = '';
    $('shareText').textContent = '';
  };
  $('closeShare').onclick = () => $('share').close();
  $('help').onclick = () => $('guide').showModal();
  $('closeGuide').onclick = () => $('guide').close();
  $('read').onclick = () => $('load').click();
  function reading(active) {
    $('workspace').setAttribute('aria-busy',String(active));
    $('inputs').inert = $('naming').inert = active;
    for (const id of ['read','save','edit','fill','schools']) $(id).disabled = active;
    if (active) {
      invalidate();
      $('hint').textContent = '正在读取清单…';
    }
  }
  $('load').onchange = async () => {
    const input = $('load');
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    reading(true);
    const turn = revision;
    try {
      if (!/\.txt$/i.test(file.name) || file.size > 16384) {
        throw Error('请选择不超过 16 KiB 的 UTF-8 清单 .txt。');
      }
      const bytes = await file.arrayBuffer();
      if (turn !== revision || historyMode) return;
      reading(false);
      applyList(JQL.decodeList(bytes),true);
    } catch (error) {
      if (turn !== revision) return;
      reading(false);
      update();
      const reason = error.name === 'Error' ? error.message : '无法读取文件，请重新选择。';
      announce('清单未导入，保留原清单。' + reason);
    }
  };
  $('reset').onclick = () => {
    if (!confirmDiscard()) return;
    reading(false);
    clearSelections();
    editMode(false);
    $('actions').hidden = historyMode;
    render();
  };
  $('fill').onclick = async () => {
    if (editing || !confirmDiscard()) return;
    invalidate();
    const turn = revision;
    inform('正在本机制作模拟件…');
    try {
      const generated = new Map();
      let i = 0;
      for (const field of fields()) {
        if (turn !== revision) return;
        if (field.optional) continue;
        const doc = await PDFLib.PDFDocument.create({updateMetadata:false});
        const page = doc.addPage([595,842]);
        const code = String(++i).padStart(2,'0');
        const ink = PDFLib.rgb(0.04,0.28,0.24);
        const green = PDFLib.rgb(0.83,0.97,0.67);
        page.drawRectangle({x:42,y:740,width:511,height:58,color:ink});
        page.drawText('JiaQile   /   OFFLINE PRACTICE',{x:64,y:763,size:14,color:green});
        page.drawText('SAMPLE  /  ' + code,{x:54,y:590,size:54,color:ink});
        page.drawText('Practice file only. Do not submit.',{x:56,y:542,size:17,color:ink});
        page.drawLine({start:{x:54,y:105},end:{x:540,y:105},thickness:1,color:ink});
        page.drawText('Match this number to the checklist before closing the app.',{x:55,y:74,size:13,color:ink});
        const bytes = await doc.save();
        generated.set(field.key,new File([bytes],'模拟材料-' + code + '.pdf',{type:'application/pdf'}));
      }
      if (turn !== revision) return;
      files.clear();
      failedChanges.clear();
      manualNames.clear();
      simulation = true;
      for (const [key,value] of generated) { samples.add(value); files.set(key,value); }
      if (!historyMode) {
        namingMode(false);
        $('name').value = '模拟同学';
      }
      render();
      $('go').focus();
    } catch {
      if (turn !== revision) return;
      update();
      announce('制作模拟件失败，请确认已完整解压并使用新版浏览器。');
    }
  };

  function downloads(results) {
    const labels = new Map(fields().map(item => [item.key,item.label]));
    const links = [];
    for (const result of results) {
      const url = URL.createObjectURL(new Blob([result.bytes],{type:'application/pdf'}));
      urls.push(url);
      const block = make('div','','product');
      const link = make('a','','download');
      link.href = url;
      link.download = result.name;
      const detail = make('div');
      const total = result.bytes.length;
      detail.append(make('b',result.name),make('p',result.pages + ' 页 · ' + size(total) + ' · ' + total.toLocaleString('zh-CN') + ' 字节'));
      link.append(detail,icon('download'));
      block.append(link);
      const ranges = make('ul','','ranges');
      for (const {key,start,end} of result.ranges) {
        const page = start === end ? start : start + '–' + end;
        const line = make('li');
        line.append(make('span','第 ' + page + ' 页'),make('span',labels.get(key)));
        ranges.append(line);
      }
      block.append(ranges);
      links.push(block);
    }
    $('links').append(...links);
    $('goArea').hidden = true;
    $('status').hidden = !historyMode;
    $('resultTitle').textContent = '下载与核对';
    $('outputCount').textContent = results.length + ' 份 PDF';
    const practice = results.some(result => result.practice);
    inform((practice ? '仅供练习，请勿提交。' : '') + '逐份下载，核对文件名和页序。',true);
  }

  $('cancelBuild').onclick = () => {
    if (!activeBuild) return;
    update();
    inform('已取消生成，保留已选材料。',true);
  };
  $('go').onclick = async () => {
    if ($('go').disabled || !plans.length) return;
    const batch = plans;
    invalidate();
    const turn = revision;
    activeBuild = new AbortController();
    $('cancelBuild').hidden = false;
    $('go').textContent = '正在本机合并…';
    inform('正在检查文件和页数，请稍候。');
    try {
      const results = await JQL_PDF.assemble(batch,new Map(files),{
        practice:historyMode || simulation,
        signal:activeBuild.signal,
        onProgress(done,total) {
          if (turn !== revision) return;
          $('go').textContent = done === total ? '正在保存 PDF…' : '正在合并 ' + done + ' / ' + total;
        }
      });
      if (turn === revision) {
        activeBuild = null;
        $('cancelBuild').hidden = true;
        downloads(results);
      }
    } catch (error) {
      if (turn !== revision) return;
      update();
      const key = error.materialKey;
      const item = fields().find(x => x.key === key);
      const message = (item ? '请检查「' + item.label + '」。' : '') + error.message;
      inform(message,true);
      if (item) {
        const button = make('button','更换「' + item.label + '」','fix');
        button.onclick = () => controls.get(key)?.click();
        $('message').append(button);
      }
    }
  };

  // Prevent browser form restoration from reviving a previous person's fields.
  function initialize() {
    reading(false);
    clearSelections();
    editMode(false);
    $('load').value = '';
    render();
    $('startup').hidden = true;
    $('workspace').hidden = false;
  }
  window.addEventListener('pagehide',() => {
    invalidate();
    clearSelections();
    $('list').replaceChildren();
    controls.clear();
    $('status').replaceChildren();
    $('text').value = '';
    if ($('share').open) $('share').close();
  });
  window.addEventListener('pageshow',event => {
    if (event.persisted) {
      if (historyMode) switchMode(false);
      initialize();
    }
  });
  initialize();
})();
