'use strict';

// Compare with two small synthetic originals. No PDF parser is needed for this step.
async function checkTrialPair(files, expected) {
  if (files.length !== 2) return '请同时选两份成品。按住 Ctrl 或 ⌘ 可连续选择。';
  const byName = new Map(files.map(file => [file.name, file]));
  const pairs = expected.map(record => [byName.get(record.name), record]);
  if (pairs.some(([file]) => !file)) {
    const prefix = expected[0].name.split('-')[0];
    return '文件名不一致。本轮前缀应为「'+prefix+'」。请按上方两个文件名选择，检查是否多了 (1)。保留旧件，勿覆盖。';
  }
  const different = name => name + ' 与本轮样例不同。请检查清单版本、选件和顺序，并下载未经编辑的成品。';
  for (const [file,record] of pairs) {
    if (file.size !== record.size) return different(record.name);
  }
  for (const [file,record] of pairs) {
    const actual = new Uint8Array(await file.arrayBuffer());
    const sample = atob(record.data);
    if (actual.length !== sample.length || actual.some((byte,i) => byte !== sample.charCodeAt(i))) {
      return different(record.name);
    }
  }
  return '';
}

// The preview only uses these fixed labels. Never serialize files, paths or browser state.
function trialNote(version, round, outcome, step, initial) {
  const choices = [
    { first:'初次报名', update:'补交获奖证明' },
    { done:'已完成并核对', stuck:'遇到问题没完成', quit:'中途退出' },
    { open:'打开应用', list:'导入清单', choose:'选择材料', generate:'生成与下载', verify:'核对成品', other:'整体体验' },
    { '':'', right:'名称和内容都正确', wrong:'修改后才正确', unknown:'没完成核对' }
  ];
  const keys = [round,outcome,step,initial];
  if (!keys.every((key,i) => typeof key === 'string' && Object.hasOwn(choices[i],key))) return '';
  const [task,status,stage,first] = keys.map((key,i) => choices[i][key]);
  return ['交齐了 '+version+' · 自助练习','任务　'+task,'结果　'+status,
    '关注步骤　'+stage, ...(first ? ['首次结果　'+first] : [])].join('\n');
}

if (typeof module !== 'undefined') module.exports = { checkTrialPair, trialNote };
