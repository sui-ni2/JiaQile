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
  let manualPrefix = '';
  let lastInputs = new WeakSet(), renamed = false;
  let historyMode = false, individual = false, editing = false;
  let simulation = false, localDraft = false;
  let draft = JQL.example;
  let rules = [JQL.custom(draft)];
  let plans = [], revision = 0, pendingList = '';
  let listFailure = '', proposed = null, lastChange = null;
  let currentCode = '', hasChecklist = false, edited = false, origin = '参赛示例';
  let shareRound = 0;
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
  const hasNames = () => manualNames.size > 0 || !!($('name').value.trim() &&
    (!simulation || $('name').value !== '模拟同学'));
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

  function renderRule(rule, data, names, requiredKeys) {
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
        const failed = failedChanges.has(item.key);
        let note = '';
        if (failed) note = selected ? '（更换失败）' : '（未添加）';
        else if (!rule.historical && item.optional && requiredKeys.has(item.key)) {
          note = '（其他组必交，同步加入）';
        } else if (item.optional && !selected) note = '（跳过）';
        order.append(make('span',item.label + note,failed ? 'failed' : selected ? 'included' : 'pending'));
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
      forgetNames();
      namingMode(false);
    }
    const data = info();
    showPrefixTip();
    const required = fields().filter(item => !item.optional);
    const requiredKeys = new Set(required.map(item=>item.key));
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
    if (!historyMode && listFailure) {
      hint.textContent = '清单未导入。请重新打开正确的清单，或选择「'+$('keepList').textContent+'」。';
      return;
    }
    const hasName = individual || !!data.name;
    if (!hasName) data.name = '前缀';
    try {
      for (const rule of rules) renderRule(rule, data, JQL.filenames(rule, data), requiredKeys);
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
      hint.textContent = '有材料未能添加或更换，请重选、移除或明确跳过可选项。';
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
      if (existing || item.optional) failedChanges.add(item.key);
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
      if (!historyMode && lastChange) {
        if (lastChange.addedRequired.includes(item.label)) details.append(make('span','新增必交','badge changed'));
        if (lastChange.promoted.includes(item.label)) details.append(make('span','改为必交','badge changed'));
      }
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
      // A picker can return after a different list has reused the same key.
      const current = () => controls.get(item.key) === button && !$('inputs').inert && !editing && !proposed;
      button.onclick = () => { if (current()) input.click(); };
      input.onchange = () => { if (current()) choose(item,input.files); };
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
        remove.onclick = () => {
          if (!current()) return;
          files.delete(item.key);
          failedChanges.delete(item.key);
          render(item.key);
        };
        fileBox.append(remove);
      } else if (failedChanges.has(item.key)) {
        details.append(make('p','未添加，请重选或明确跳过。','error'));
        const skip = make('button','跳过','skip');
        skip.setAttribute('aria-label','跳过'+item.label);
        skip.onclick = () => {
          if (!current()) return;
          failedChanges.delete(item.key);
          render(item.key);
        };
        fileBox.append(skip);
      }
      row.ondragover = event => {
        event.preventDefault();
        if (current()) row.classList.add('dragging');
      };
      row.ondragleave = () => row.classList.remove('dragging');
      row.ondrop = event => {
        event.preventDefault();
        row.classList.remove('dragging');
        if (current()) choose(item,event.dataTransfer.files);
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

  // Let users undo a partial prefix edit, including an IME composition. Once
  // they use a different prefix, the old per-output names must not reappear.
  const prefixValue = () => $('name').value.trim().normalize('NFC');
  const prefixChanged = () => manualNames.size > 0 && prefixValue() !== manualPrefix;
  function forgetNames() {
    manualNames.clear();
    manualPrefix = '';
  }
  function reviewSubject(cue) {
    if (!cue.redacted.length) return '匿名件';
    return cue.anonymous.length ? '匿名件和脱敏版' : '脱敏版';
  }

  function sharedNotice(cue) {
    const subject = cue.redacted.length && cue.anonymous.length ? '不同组之间' : reviewSubject(cue)+'与其他组';
    return subject+'有同名材料，选中会共用同一文件。';
  }

  function showPrefixTip() {
    const tip = $('prefixTip');
    // Compare selection objects only. Never keep a list of local paths or
    // retain a removed file for this reminder.
    const kept = renamed ? [...files.values()].filter(file=>lastInputs.has(file)).length : 0;
    let message = kept ? kept+' 项仍沿用上次生成时的选件。换批请先清空材料。' : '';
    if (!individual && manualNames.size) {
      message += prefixChanged() ? '使用新前缀生成成功或切回逐份命名时，将清除旧的逐份名称。' :
        '同一前缀切回逐份命名可保留改名。';
    }
    const cue = !editing && !historyMode && !listFailure && JQL.identityReview(rules[0]);
    if (cue) {
      const subject = reviewSubject(cue);
      if (cue.shared.length) message += sharedNotice(cue)+'版本不同时请先编辑清单，给材料取不同名称。';
      message += '请按通知核对'+subject+'的文件名、页面和元数据。工具不会替你脱敏或匿名化。';
    }
    if (tip.textContent !== message) tip.textContent = message;
  }
  function namingMode(split) {
    individual = split;
    $('name').hidden = $('nameLabel').hidden = split;
    $('names').hidden = !split;
    $('rename').textContent = split ? '改用统一前缀' : '逐份命名';
    $('names').replaceChildren();
    nameInputs.length = 0;
    if (!split) return;
    if (prefixChanged()) forgetNames();
    manualPrefix = prefixValue();
    rules[0].outputs.forEach(({title}, index) => {
      const input = make('input');
      input.type = 'text';
      input.id = 'filename-' + index;
      input.maxLength = 114;
      input.autocomplete = 'off';
      input.spellcheck = false;
      const defaultName = manualPrefix ? manualPrefix + '-' + title : title;
      input.value = manualNames.get(index) ?? defaultName;
      input.oninput = () => {
        if (nameInputs[index] !== input || $('naming').inert || proposed) return;
        if (input.value === defaultName) manualNames.delete(index);
        else manualNames.set(index,input.value);
        renamed = true;
        update();
      };
      const label = make('label','第 ' + (index + 1) + ' 份 · ' + title + '（自动加 .pdf）');
      label.htmlFor = input.id;
      nameInputs.push(input);
      $('names').append(label,input);
    });
  }
  function clearSelections() {
    files.clear();
    lastInputs = new WeakSet();
    renamed = false;
    failedChanges.clear();
    forgetNames();
    $('prefixTip').textContent = '';
    simulation = false;
    $('name').value = '';
    $('exception').checked = $('phd').checked = false;
    namingMode(false);
  }
  function editMode(open) {
    editing = open;
    edited = false;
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
    const what = [changed && '未应用的清单文字',hasLocal() && '已选的材料',hasNames() && '命名'].filter(Boolean).join('和');
    if (!what) return true;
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
    showListState();
    render();
  }

  function changeSummary(diff) {
    const brief = names => {
      const text = names.join('、');
      if (text.length <= 36 && names.length <= 3) return text;
      return names.length+' 项（见详情）';
    };
    return [
      diff.addedRequired.length && '新增必交 '+brief(diff.addedRequired),
      diff.promoted.length && '改为必交 '+brief(diff.promoted),
      diff.nowOptional.length && '现可不选 '+brief(diff.nowOptional),
      diff.alsoIncluded.length && '选填组仍会同步加入 '+brief(diff.alsoIncluded),
      diff.reordered.length && '顺序调整 '+brief(diff.reordered),
      diff.removed.length && '这份清单未列出 '+brief(diff.removed)
    ].filter(Boolean).join(' · ') || '请核对各组的材料和选填要求。';
  }
  function showListState() {
    const failed = !historyMode && !!listFailure;
    $('origin').textContent = failed && hasChecklist ? '原清单' : origin;
    $('keepList').textContent = hasChecklist ? '继续使用原清单' : '返回参赛示例';
    $('importFailure').hidden = !failed || !!proposed?.mismatch;
    $('listError').textContent = failed ? listFailure : '';
    $('save').disabled = $('edit').disabled = failed;
    $('fill').disabled = failed || editing;
    $('codeLine').hidden = historyMode || editing || !hasChecklist || !currentCode;
    $('changes').hidden = historyMode || editing || failed || !lastChange;
  }
  function pauseImport(reason) {
    const kept = hasChecklist ? '原清单仍在' : '当前仍是参赛示例';
    listFailure = '清单未导入。'+reason+' '+kept+'，已暂停生成和分享。';
    showListState();
  }
  function refreshCode() {
    const text = draft;
    currentCode = '';
    $('listCode').textContent = '';
    $('codeLine').hidden = true;
    $('copyHandoff').disabled = $('downloadList').disabled = true;
    JQL.listCode(rules[0]).then(code=>{
      if (draft !== text) return;
      currentCode = code;
      $('listCode').textContent = code;
      $('codeLine').hidden = historyMode || editing || !hasChecklist || !code;
      $('copyHandoff').disabled = $('downloadList').disabled = false;
      if (pendingList === text) showHandoff();
    });
  }
  function applyList(text, {imported=false, next=JQL.custom(text), mismatch=''} = {}) {
    const normalized = JQL.serialize(next);
    const changed = normalized !== draft;
    const reselect = imported || changed || edited || text !== draft;
    const replacing = hasLocal() || hasNames() || failedChanges.size > 0;
    const unsaved = changed && imported && localDraft;
    const compare = hasChecklist || replacing || files.size > 0;
    const diff = changed && compare ? JQL.changes(rules[0],next) : null;
    const proposal = {next,normalized,changed,imported,diff,reselect,mismatch};
    if (mismatch || unsaved || (reselect && replacing)) {
      proposed = proposal;
      if (mismatch) {
        // Esc and an abandoned second file picker must not re-enable old outputs.
        pauseImport(mismatch+' 请核对最新通知。');
      }
      $('hint').textContent = '核对后再决定是否替换清单。';
      $('go').textContent = '等待核对清单';
      $('reviewTitle').textContent = mismatch ? '文件名和正文的清单码不一致' : changed ? '核对清单变化' : '清单内容相同';
      $('reviewCodes').textContent = mismatch || '请对照最新通知，清单码不能判断新旧。';
      if (!mismatch) Promise.all([JQL.listCode(rules[0]),JQL.listCode(next)]).then(([before,after])=>{
        if (proposed !== proposal) return;
        $('reviewCodes').textContent = before && after ?
          '当前 '+before+'  →  待用 '+after+'。请对照最新通知，清单码不能判断新旧。' :
          '此浏览器未提供清单码，请逐行对照最新通知。';
      });
      $('reviewText').hidden = !mismatch;
      $('reviewText').textContent = mismatch ? normalized : '';
      $('reviewSummary').textContent = diff ? changeSummary(diff) : mismatch ?
        '请逐项核对下方正文。清单码不能判断哪一版更新。' :
        '无法判断是否为同一批次。换批时请重新选择材料，沿用原件前请逐份核对。';
      $('reviewRows').replaceChildren(...(diff?.details || []).map(line=>make('li',line)));
      const loss = [unsaved && '尚未下载的自制清单',replacing && '当前选件和命名'].filter(Boolean);
      const discard = loss.length ? '确认后将清除'+loss.join('和')+'。原件和已下载文件仍在本机。' : '';
      $('reviewLoss').textContent = (mismatch ? '请对照最新通知。不确定时，另选清单。' : '')+discard;
      $('cancelList').textContent = mismatch ? '另选清单' : editing ? '返回编辑' : listFailure ? '取消替换' : '保留原清单';
      $('acceptList').textContent = mismatch ? '已核对，使用正文' : replacing ? '应用并重选' : '替换清单';
      $('cancelList').className = mismatch ? 'primary' : '';
      $('acceptList').className = mismatch ? '' : 'primary';
      $('review').showModal();
      return;
    }
    useList(proposal);
  }
  function useList({next,normalized,changed,imported,diff,reselect}) {
    if (reselect) {
      clearSelections();
      lastChange = diff;
      $('changeDetail').open = false;
      $('changeRows').replaceChildren(...(diff?.details || []).map(line=>make('li',line)));
      $('changeTitle').textContent = diff ? '与上一份清单相比' : '';
      $('changeSummary').textContent = diff ? changeSummary(diff) : '';
      $('changeTip').textContent = diff ? '按当前清单重新选件和命名。旧成品请分开存放，勿混交。' : '';
      if (diff && diff.details.length <= 3 && diff.details.join('').length <= 140) $('changeDetail').open = true;
    }
    if (changed) localDraft = !imported && normalized !== JQL.example;
    draft = normalized;
    rules = [next];
    listFailure = '';
    hasChecklist = true;
    editMode(false);
    if (imported || changed) origin = imported ? '已导入' : draft === JQL.example ? '参赛示例' : '自定义';
    refreshCode();
    showListState();
    render();
    if (diff) $('changes').focus();
    else $('edit').focus({preventScroll:true});
  }
  function cancelReview() {
    if (!proposed || $('review').open) return;
    proposed = null;
    showListState();
    update();
    if (editing) $('text').focus();
    else if (listFailure) $('listError').focus();
    else inform('未替换，仍使用原清单。请核对适用批次。',true);
  }
  $('review').onclose = cancelReview;
  $('cancelList').onclick = () => {
    const retry = proposed?.mismatch;
    $('review').close();
    if (retry) {
      // Finish the cancellation before a fast second import can begin.
      cancelReview();
      $('load').click();
    }
  };
  $('acceptList').onclick = () => {
    if (!proposed) return;
    const pending = proposed;
    proposed = null;
    $('review').close();
    useList(pending);
  };
  $('custom').onclick = () => switchMode(false);
  $('schools').onclick = () => switchMode(true);
  $('name').oninput = () => {
    if ($('naming').inert || proposed) return;
    renamed = true;
    update();
  };
  $('rename').onclick = () => {
    namingMode(!individual);
    update();
    (nameInputs[0] || $('name')).focus();
  };
  $('exception').onchange = $('phd').onchange = () => {
    const keep = new Set(fields().map(x => x.key));
    for (const key of [...files.keys(),...failedChanges]) if (!keep.has(key)) {
      files.delete(key);
      failedChanges.delete(key);
    }
    render();
  };
  $('edit').onclick = () => {
    editMode(true);
    showListState();
    update();
    $('text').focus();
  };
  $('cancelEdit').onclick = () => {
    editMode(false);
    showListState();
    update();
    $('edit').focus();
  };
  $('text').oninput = () => {
    edited = true;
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
      applyList($('text').value);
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
  // In canonical text a heading ends in ASCII ] and optional items in ?.
  // rc.1 treats a required label ending in 】 or ］ as a broken heading.
  const needsNewReader = text => /[】］]$/mu.test(text);
  function showHandoff() {
    const check = currentCode ? '核对清单码 '+currentCode : '逐行核对清单';
    $('handoff').textContent = '在电脑上用'+$('appVersion').textContent+' 或更新版，点「打开清单」选择随附的 .txt，'+check+
      '。同名项在任一组必交，选填处也会加入。rc.2 的预览可能显示跳过。'+
      '导入报错请勿生成，rc.1 可能沿用旧要求。按最新通知准备 '+rules[0].outputs.length+
      ' 份 PDF。换批先清空材料，提交前核对文件名和每一页。工具下载 https://github.com/sui-ni2/JiaQile';
  }
  $('save').onclick = () => {
    if ($('save').disabled || historyMode || editing) return;
    pendingList = JQL.serialize(rules[0]);
    shareRound++;
    $('shareText').textContent = pendingList;
    const reminders = fields().map(JQL.sharedRequirement).filter(Boolean);
    const cue = JQL.identityReview(rules[0]);
    if (cue?.shared.length) {
      reminders.unshift(sharedNotice(cue));
    }
    $('sharedRows').replaceChildren(...reminders.map(line=>make('li',line)));
    $('sharedWarning').hidden = !reminders.length;
    $('legacyWarning').hidden = !needsNewReader(pendingList);
    showHandoff();
    $('copyStatus').textContent = '只复制上方说明。系统剪贴板可能同步。';
    $('share').showModal();
  };
  $('copyHandoff').onclick = async () => {
    if (!pendingList || !$('share').open || $('copyHandoff').disabled) return;
    const round = shareRound;
    const note = $('handoff');
    try {
      await navigator.clipboard.writeText(note.textContent);
      if (round === shareRound) $('copyStatus').textContent = '已复制说明。请自行附上空白清单和通知。';
    } catch {
      if (round !== shareRound) return;
      const selection = window.getSelection();
      selection.selectAllChildren(note);
      $('copyStatus').textContent = '请按 Ctrl+C 或 ⌘C 复制已选中的说明。';
    }
  };
  $('downloadList').onclick = () => {
    if (!pendingList) return;
    const link = make('a');
    const url = URL.createObjectURL(new Blob([pendingList],{type:'text/plain;charset=utf-8'}));
    link.href = url;
    const version = needsNewReader(pendingList) ? '-请用rc.2或新版' : '';
    link.download = '交齐了-空白清单'+version+(currentCode ? '-'+currentCode : '')+'.txt';
    link.click();
    localDraft = false;
    setTimeout(() => URL.revokeObjectURL(url),30000);
    $('share').close();
  };
  $('share').onclose = () => {
    if ($('share').open) return;
    shareRound++;
    pendingList = '';
    $('shareText').textContent = '';
    $('sharedRows').replaceChildren();
    $('sharedWarning').hidden = true;
    $('legacyWarning').hidden = true;
    $('handoff').textContent = '';
    $('copyStatus').textContent = '';
  };
  $('closeShare').onclick = () => $('share').close();
  $('help').onclick = () => $('guide').showModal();
  $('closeGuide').onclick = () => $('guide').close();
  $('read').onclick = () => $('load').click();
  $('retryList').onclick = $('read').onclick;
  $('keepList').onclick = () => {
    listFailure = '';
    showListState();
    update();
    inform(hasChecklist ? '已继续使用原清单。请核对适用批次。' : '已返回参赛示例。请先核对是否符合实际要求。',true);
  };
  function reading(active) {
    $('workspace').setAttribute('aria-busy',String(active));
    $('inputs').inert = $('naming').inert = active;
    for (const id of ['read','save','edit','fill','schools','keepList','retryList']) $(id).disabled = active;
    if (!active) showListState();
    if (active) {
      invalidate();
      $('go').textContent = '读取清单中';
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
      const text = JQL.decodeList(bytes);
      const next = JQL.custom(text);
      const expected = JQL.fileListCode(file.name);
      const actual = expected ? await JQL.listCode(next) : '';
      if (turn !== revision || historyMode) return;
      const mismatch = actual && expected !== actual ? '文件名标注 '+expected+'，正文清单码为 '+actual+'。' : '';
      reading(false);
      applyList(text,{imported:true,next,mismatch});
    } catch (error) {
      if (turn !== revision) return;
      reading(false);
      const reason = error.name === 'Error' ? error.message : '无法读取文件，请重新选择。';
      pauseImport(reason);
      update();
      $('listError').focus();
    }
  };
  $('reset').onclick = () => {
    if (!confirmDiscard()) return;
    reading(false);
    clearSelections();
    editMode(false);
    $('actions').hidden = historyMode;
    showListState();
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
      forgetNames();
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

  function reviewCopies(results,turn) {
    const pairs = results.flatMap(result=>result.sameInputs);
    const cue = historyMode || simulation ? null : JQL.identityReview(rules[0],results,prefixValue());
    const shared = cue?.shared || [];
    const prefixed = cue?.prefixed || [];
    const identityRisk = shared.length || prefixed.length;
    if (!pairs.length && !identityRisk) return downloads(results);
    const labels = new Map(fields().map(item=>[item.key,item.label]));
    const names = pairs.map(([a,b])=>'「'+labels.get(a)+'」和「'+labels.get(b)+'」');
    $('goArea').hidden = true;
    const redacted = cue?.redacted.length;
    $('resultTitle').textContent = identityRisk ? '请核对'+reviewSubject(cue) : '请核对文件版本';
    const messages = [];
    if (shared.length) {
      const first = shared.slice(0,3);
      let detail;
      if (results.length>2) {
        detail = first.map(k=>{
          const owners = results.flatMap((r,i)=>r.ranges.some(item=>item.key===k)?[i+1]:[]);
          return '第 '+owners.join('、')+' 份共用「'+labels.get(k)+'」';
        }).join('，');
      } else {
        const subject = redacted && cue.anonymous.length ? '两个版本' : reviewSubject(cue)+'与其他组';
        detail = subject+'共用'+first.map(k=>'「'+labels.get(k)+'」').join('、');
      }
      messages.push(detail+(shared.length>3?'等 '+shared.length+' 项':'')+'。换件会同时替换。版本不同时，请编辑清单分开命名并重选。');
    }
    if (prefixed.length) {
      const subject = redacted ? '文件' : '匿名件';
      messages.push('第 '+prefixed.map(i=>i+1).join('、')+' 份'+subject+'的名称仍含统一前缀，请按通知核对是否应保留。');
    }
    if (pairs.length) messages.push(names.join('、')+'的内容相同。若原件和'+(redacted?'其他版本':'匿名件')+'需要分开，请更换文件后重新生成。');
    if (identityRisk) messages.push(redacted ?
      '工具不会替你脱敏。请按通知核对要保留和隐藏的信息，检查文件名、每一页和元数据。' :
      '工具不会匿名化。请核对文件名、每一页和元数据。');
    inform(messages.join(''),true);
    // The approval applies only to this exact, unchanged generation.
    let decided = false;
    function action(label,run) {
      const button = make('button',label,'fix');
      button.onclick = () => {
        if (decided || turn !== revision) return;
        decided = true;
        run();
      };
      $('message').append(button);
    }
    if (shared.length) action('编辑清单，分开选件',()=> $('edit').click());
    if (prefixed.length) action('修改文件名',()=>{
      if (!individual) namingMode(true);
      update();
      nameInputs[prefixed[0]]?.focus();
    });
    if (pairs.length) action('返回检查选件',()=>{
      update();
      controls.get(pairs[0][1])?.focus();
    });
    const confirm = redacted ? '已核对版本要求，显示下载' : '已核对匿名要求，显示下载';
    action(identityRisk ? confirm : '确认共用，显示下载',()=>downloads(results));
  }

  function downloads(results) {
    lastInputs = historyMode || simulation ? new WeakSet() : new WeakSet(files.values());
    renamed = false;
    if (!individual && prefixChanged()) forgetNames();
    showPrefixTip();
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
    inform((practice ? '仅供练习，请勿提交。' : '') +
      (lastChange && !historyMode ? '请与旧成品分开保存。' : '') + '逐份下载，核对文件名和页序。',true);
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
        reviewCopies(results,turn);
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
    refreshCode();
    showListState();
    $('load').value = '';
    render();
    $('startup').hidden = true;
    $('workspace').hidden = false;
  }
  window.addEventListener('pagehide',() => {
    invalidate();
    proposed = null;
    if ($('review').open) $('review').close();
    if ($('guide').open) $('guide').close();
    // A restored tab should start like a new visit, without old labels in
    // the comparison panels or an earlier user's pending replacement.
    draft = JQL.example;
    rules = [JQL.custom(draft)];
    origin = '参赛示例';
    listFailure = currentCode = '';
    hasChecklist = localDraft = editing = edited = false;
    lastChange = null;
    for (const id of ['reviewRows','changeRows']) $(id).replaceChildren();
    for (const id of ['reviewCodes','reviewText','reviewSummary','changeSummary','listError','listCode']) $(id).textContent = '';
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
