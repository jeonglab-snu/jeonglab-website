// 학술연구논문의 분야 구분: 과학 분야 / 교육 분야 (정대홍 교수 결정, 2026-12-21).
// 기준(README '분야 구분' 절): 1) 예외 목록(OVERRIDES, 제목 앞부분) 2) 교육 학술지면 교육
// 3) 과학 학술지라도 제목이 교육 연구(학생·교사·수업·교육과정 등)면 교육 4) 나머지는 과학.
// 이 파일은 포트폴리오 폴더마다 같은 내용이어야 합니다(검사가 확인). 화면(field-groups.js)과 스크립트가 함께 씁니다.
(function (root) {
  const EDU_VENUE = /교육|교과|교사|영재|교원|수업|학습|교양|어문|리터러시|Educat|Teach|Learning|Pedagog|Curricul|Instruction|Pendidikan|Keguruan|Tarbiyah|Serambi Ilmu|Outreach|Brain, Digital|Mixed Methods|SAGE Open|KnE Social|Science & Education|Vocational|AERA|Science and Children|Developmental Psychology|Creative Leader/i;
  const EDU_TITLE = /교육|학생|학습|교사|수업|교과|영재|대학수학능력시험|수능|학업성취|개념\s?변화|인지갈등|소집단|학교|사범대|student|teacher|classroom|curricul|educat|pedagog|school|undergraduate|learner|literacy|리터러시/i;
  // 자동 기준이 틀리는 논문: 제목 앞부분 → 'science' | 'education'
  const OVERRIDES = {
    '기체 부피변화를 이용한 화학반응속도 측정 실험의 이해 및 개선 연구': 'education',
    '화학Ⅰ 금속의 반응성 실험의 문제점 분석 및 개선방안': 'education',
    '지진 재해에 대한 시민들의 준비도 분석': 'education',
    '계획과 검토 단계를 강조한 문제 해결 전략의 효과': 'education',
    '거꾸로 교실을 적용한 일반화학실험 강좌': 'education',
    'National Science Museum Administrators': 'education',
    // 확장 명단(정년퇴임 교수, 2026-12-24): 과학 학술지에 실렸거나 학술지 이름으로 가려지지 않는 과학교육 연구
    'Creativity and Visual Images of Physical Environment in a Museum': 'education',
    'Inferences Frequently Used in Earth Science': 'education',
    '초등 과학 포트폴리오 체제의 적용이': 'education',
    '한국 지구과학 올림피아드 문항 분석': 'education',
    'A Study of Visitor Behavior in Informal Learning Setting': 'education',
    '자연사박물관의 전시에 반영된 과학의 본성': 'education',
    'Comparing the Formats and Content of the State Science': 'education',
    '‘과학동아’ 지구과학 기사의 언어적 특성': 'education',
    '지구과학 탐구의 특징을 반영한 탐구 활동의 분석틀': 'education',
    '지구과학 논문의 언어 특성 이해': 'education',
    'Review : Item Analysis on Earth Science Area': 'education',
    'Articles : Analysis and Comparison of the Project Synthesis': 'education',
    'k-Nearest Neighbors(k-NN)을 활용한 핵심역량': 'education',
    'The Relationship Between Diverse Components of Intelligence and Creativity': 'education',
    '쏠림 체험에 대한 부주의한 해석': 'education',
    '토픽 모델링을 활용한 양자역학 관련 기사': 'education',
    'Factors Triggering Thought Experiments in Small Group': 'education',
    '입자-파동 이중성에 대한 교재의 표현': 'education',
    '물리식의 의미에 대한 분석': 'education',
    'How to compare the social foundations of science culture': 'education',
    'A New Method of Understanding Learning in Science Centers': 'education',
    // 과학 학술지에 실린 물리·해양 교육 연구(정대홍 교수 확인, 2026-12-24)
    '『The Evolution of Physics (1938)』': 'education',
    '새로운 일반물리학 교재 개발의 가능성과 방향': 'education',
    '일반물리학 교재에 나타난 마찰력 관련 서술': 'education',
    '대학 일반물리학 교재에 대한 반성과 전망': 'education',
    '물리 문제 해결의 새로운 접근': 'education',
    '각운동량 보존법칙을 이용한 `회전하는 좌표계': 'education',
    '주간보고서에 나타난 전공역학 수강생들의 마찰력': 'education',
    '해양에 대한 호기심과 친근감 향상을 위한 해양캠프': 'education',
    'Analysis of the infinite potential well models in the modern physics textbooks': 'education',
    '전기 회로에 대한 물 회로 비유 모형': 'education',
    '대학 물리학 교재에 제시된 반도체와 다이오드': 'education',
    '일반 직업 영역에서 물리 전공의 유용성': 'education',
  };
  const norm = s => String(s || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
  const ov = Object.entries(OVERRIDES).map(([k, v]) => [norm(k), v]);
  const classify = (title, venue) => {
    const t = norm(title);
    const o = ov.find(([k]) => t.startsWith(k));
    if (o) return o[1];
    if (EDU_VENUE.test(String(venue || ''))) return 'education';
    if (EDU_TITLE.test(String(title || ''))) return 'education';
    return 'science';
  };
  const api = {classify, LABELS: {science: '과학 분야', education: '교육 분야'}, ORDER: ['science', 'education']};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PUBLICATION_FIELDS = api;
})(typeof window !== 'undefined' ? window : globalThis);
