(() => {
  'use strict';
  const trial = /*TRIAL_DATA*/ null;
  const $ = id => document.getElementById(id);
  const round = $('round');
  const feedback = ['feedbackOutcome','feedbackStep','feedbackFirst'].map($);
  const note = $('feedbackText');
  const picker = $('checkFiles');
  const verdict = $('verdict');
  let epoch = 0;
  let noteEpoch = 0;

  function status(state, text) {
    verdict.dataset.state = state;
    verdict.textContent = text;
  }
  function preview() {
    noteEpoch++;
    $('noteStatus').textContent = '';
    note.value = trialNote(trial.version, round.value, ...feedback.map(select => select.value));
    $('saveNote').disabled = $('copyNote').disabled = !note.value;
  }
  function clearNote() {
    feedback.forEach(select => { select.value = ''; });
    preview();
  }
  function showRound() {
    epoch++;
    const extra = round.value === 'update';
    const [registration,review] = trial[round.value];
    $('prefix').textContent = registration.name.split('-')[0];
    $('registration').textContent = registration.name;
    $('reviewFile').textContent = review.name;
    $('firstCount').textContent = extra ? '4 页' : '3 页';
    $('firstOrder').textContent = 'A-72/1 → A-13/1 → A-13/2' + (extra ? ' → A-48/1' : '');
    $('listPath').textContent = extra ? '补件 / 社团清单-新版.txt' : '练习 / 社团清单.txt';
    $('roundHint').textContent = extra
      ? '回到交齐了原窗口，打开新版清单。核对「获奖证明」已改为必交，点「应用并重选」。选 4 份原件，前缀改填「青禾队补件」。'
      : '先把整个试用包解压到新文件夹。保留本页，生成后回来核对。';
    $('extraHint').textContent = extra ? '再从「补件」文件夹选择获奖证明。' : '获奖证明留空。';
    $('switchRound').textContent = extra ? '← 回到初次报名' : '继续练习补件 →';
    document.querySelector('h1').textContent = extra ? '补一份证明，核对新版 PDF' : '三份材料，交出两份 PDF';
    $('order').open = false;
    picker.value = '';
    status('idle','也可以不选文件，直接按下方页码核对。');
    clearNote();
  }
  $('switchRound').addEventListener('click', () => {
    round.value = round.value === 'first' ? 'update' : 'first';
    showRound();
    round.focus();
  });
  round.addEventListener('change',showRound);
  picker.addEventListener('change', async () => {
    const current = ++epoch;
    const files = Array.from(picker.files);
    picker.value = '';
    status('checking','正在本机核对…');
    try {
      const error = await checkTrialPair(files,trial[round.value]);
      if (current === epoch) status(error ? 'fail' : 'pass',
        error || '核对通过。两份文件的名称和内容都与本轮练习答案一致。');
    } catch {
      if (current === epoch) status('fail','无法读取文件，请重新选择，或按下面的编号手动核对。');
    }
  });
  feedback.forEach(select => select.addEventListener('change',preview));
  $('clearNote').addEventListener('click',clearNote);
  $('copyNote').addEventListener('click',async () => {
    const current = noteEpoch;
    if (!note.value) return;
    try {
      await navigator.clipboard.writeText(note.value);
      if (current === noteEpoch) $('noteStatus').textContent = '已复制，尚未发送。';
    } catch {
      if (current !== noteEpoch) return;
      note.focus();
      note.select();
      $('noteStatus').textContent = '已选中文字，请按 Ctrl+C 或 ⌘C 复制。';
    }
  });
  $('saveNote').addEventListener('click',() => {
    if (!note.value) return;
    const link = document.createElement('a');
    link.download = '交齐了-试用反馈.txt';
    link.href = URL.createObjectURL(new Blob([note.value],{type:'text/plain;charset=utf-8'}));
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href),30000);
    $('noteStatus').textContent = '已请求本地下载，尚未发送。';
  });
  round.value = 'first';
  showRound();
})();
