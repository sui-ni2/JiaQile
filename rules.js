// Historical samples. Only identity and student are shared across schools.
globalThis.JQL_RULES = [
  {
    id: 'swufe',
    title: '西南财经大学工商管理学院 · 2026级',
    source: 'https://yzcx.swufe.edu.cn/chaxun/yzb/tms/2026/02fs/01fszb/004cailiao.pdf',
    historical: true,
    subject: '2025西财工商推免生-{major}-{name}',
    notes: [
      '仅演示常规硕士推免。2025 年 9 月 5 日已截止，邮件主题按原通知用 2025。',
      '第 1 至 10 项须用彩色扫描件。无需标页码，勿加目录或其他材料。特殊情况的说明放在第 10 项之后。',
      '核对两份 PDF 和邮件主题。该批次只收第一封邮件，命名不符合要求会被拒收。'
    ],
    outputs: [
      {
        name: '{major}-{name}-报名材料.pdf',
        items: [
          { key: 'swufe_application', label: '免试攻读研究生申请表', hint: '从报名系统下载打印 2026 级申请表。' },
          { key: 'identity', label: '身份证', hint: '二代身份证正反面须在同一页。' },
          { key: 'student', label: '学生证', hint: '至少注册到第 5 学期，个人信息页和注册页合在一页。' },
          { key: 'swufe_enrollment', label: '学籍在线验证报告', hint: '核对学信网出具的教育部学籍在线验证报告。' },
          { key: 'swufe_transcript', label: '本科成绩单', hint: '本科前三学年，至少覆盖前 5 学期，加盖教务处公章。' },
          { key: 'swufe_language', label: '外语考试证明', hint: '等级证书或成绩通知单。' },
          { key: 'swufe_awards', label: '获奖证书', optional: true },
          { key: 'swufe_activities', label: '社会活动证明', optional: true },
          { key: 'swufe_letter_1', label: '专业教师推荐信 1', hint: '推荐人须为副教授或以上职称的专业教师。' },
          { key: 'swufe_letter_2', label: '专业教师推荐信 2', hint: '须由另一名副教授或以上职称的专业教师出具。' },
          { key: 'swufe_politics', label: '思政调查表' },
          { key: 'swufe_exception', label: '特殊情况书面说明', when: 'exception', hint: '因故无法盖章等特殊情况须附说明。' }
        ]
      },
      {
        name: '{major}-{name}-学术成果.pdf',
        items: [
          { key: 'swufe_research', label: '学术成果', hint: '提交一份与报考专业相关的成果，使用学校统一封面。' }
        ]
      }
    ]
  },
  {
    id: 'guet',
    title: '桂林电子科技大学信息与通信学院 · 2027级',
    source: 'https://www.guet.edu.cn/dept2/2026/0924/c948a160260/page.htm',
    historical: true,
    subject: '2027推免生+{name}',
    notes: [
      '该批次报名已于 2026 年 10 月 13 日截止。需签字、盖章的材料要先完成签章再扫描。',
      '通知要求邮件主题同文件名。示例保留加号，主题省略 .pdf，请向学院复核。',
      '复试报到须现场交全套纸质材料。申请表一式两份，两证各带原件和一份复印件，原件备查，复印件留存。'
    ],
    outputs: [
      {
        name: '2027推免生+{name}.pdf',
        items: [
          { key: 'guet_application', label: '接收推免生申请表', hint: '使用桂电 2027 年表格，一式两份。请核对扫描份数。' },
          { key: 'student', label: '学生证', hint: '须在有效期内，准备原件和一份复印件。' },
          { key: 'identity', label: '身份证', hint: '须在有效期内，准备原件和一份复印件。' },
          { key: 'guet_politics', label: '思想政治素质和品德考核表', hint: '使用推免生版本。' },
          { key: 'guet_evidence', label: '科研成果、获奖或英语水平证明', hint: '复试时提供相关原件、复印件或扫描件。' },
          { key: 'guet_pledge', label: '诚信复试承诺书', hint: '使用桂电 2027 年推免生版本。' },
          { key: 'guet_letter_1', label: '专家推荐书 1', when: 'phd', hint: '直博须有至少两名报考学科领域的教授级专家推荐。' },
          { key: 'guet_letter_2', label: '专家推荐书 2', when: 'phd', hint: '须由另一名报考学科领域的教授级专家出具。' }
        ]
      }
    ]
  }
];
