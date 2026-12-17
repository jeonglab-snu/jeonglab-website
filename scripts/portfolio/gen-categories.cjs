// 목록 카드의 '논문 키워드'만 다시 셉니다(서지 분석 페이지는 그대로).
// 사용: node scripts/portfolio/gen-categories.cjs   (playwright 필요, gen-analysis.cjs 와 같은 화면 목록을 씀)
// 분류 규칙: scripts/review/portfolio/research-categories.yaml, 기준: README '논문 키워드' 절.
// 포트폴리오 폴더가 여러 개이면(본 목록 + 별도 목록) 폴더마다 따로 셉니다.
const {collectAll, updateCategories, MULTI, findDirs} = require('./gen-analysis.cjs');
if (MULTI) {
  for (const d of findDirs()) require('child_process').execFileSync(process.execPath, [__filename], {stdio: 'inherit', env: {...process.env, PORTFOLIO_DIR: d}});
} else (async () => {
  const {slugs, data} = await collectAll();
  updateCategories(slugs, data);
})();
