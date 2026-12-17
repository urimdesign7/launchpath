const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();

function classifyCategory(title, meta) {
  const text = `${title} ${meta}`;
  if (/입주|보육센터|혁신공간|멤버십|팩토리관|창업센터/.test(text)) {
    return { cat: "space", catLabel: "입주·공간" };
  }
  if (/행사|네트워킹|상담회|포럼|참석자|밋업|교육/.test(text)) {
    return { cat: "event", catLabel: "네트워킹·상담·행사" };
  }
  if (/주관기관|특별귀화|통합공고/.test(text)) {
    return { cat: "org", catLabel: "주관기관·기타" };
  }
  return { cat: "biz", catLabel: "사업화·오픈이노베이션" };
}

function parseKStartupHtml(html) {
  const map = new Map();
  const re = /go_view\((\d+)\)[\s\S]*?<p class="tit">([\s\S]*?)<\/p>([\s\S]{0,700})/g;
  const today = new Date().toISOString().slice(0, 10);
  let m;

  while ((m = re.exec(html)) !== null) {
    const id = m[1];
    const title = m[2].replace(/<[^>]+>/g, "").replace(/새로운게시글/g, "").replace(/\s+/g, " ").trim();
    const txt = m[3].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const reg = (txt.match(/등록일자\s*(\d{4}-\d{2}-\d{2})/) || [])[1] || "-";
    const end = (txt.match(/마감일자\s*(\d{4}-\d{2}-\d{2})/) || [])[1] || "";

    if (end && end < today) continue;

    const orgMatch = txt.match(/(?:창업진흥원|경기도경제과학진흥원|광운대학교산학협력단|충북테크노파크|한국외국어대학교연구산학협력단|부산대학교병원|대구디지털혁신진흥원|한국도로공사|씨엔티테크\(주\)|알파브라더스|마포청년창업취업지원센터|중원유스센터|춘천시1인창조기업지원센터)/);
    const org = orgMatch ? orgMatch[0] : "K-Startup 공고기관";
    const { cat, catLabel } = classifyCategory(title, txt);
    const prev = map.get(id);

    if (!prev || (reg !== "-" && prev.reg === "-")) {
      map.set(id, {
        id,
        cat,
        catLabel,
        title,
        org,
        reg,
        end: end || "상시/확인필요",
        url: `https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=${id}`
      });
    }
  }

  return [...map.values()];
}

exports.notices = onRequest({ region: "asia-northeast3", cors: true }, async (req, res) => {
  try {
    const response = await fetch("https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do", {
      headers: { "User-Agent": "LaunchPath-Notice-Fetcher/1.0" }
    });

    if (!response.ok) {
      throw new Error(`Upstream HTTP ${response.status}`);
    }

    const html = await response.text();
    const items = parseKStartupHtml(html);
    const payload = {
      source: "K-Startup",
      fetchedAt: new Date().toISOString(),
      count: items.length,
      items
    };

    // Cache in Firestore notices_cache/kstartup
    await db.collection("notices_cache").doc("kstartup").set(payload);

    res.set("Cache-Control", "public, max-age=1800, s-maxage=3600");
    res.status(200).json({ ok: true, ...payload });
  } catch (err) {
    // Fallback to Firestore cache if upstream fails
    const snap = await db.collection("notices_cache").doc("kstartup").get();
    if (snap.exists) {
      res.status(200).json({ ok: true, cached: true, ...snap.data() });
      return;
    }
    res.status(500).json({ ok: false, error: err.message || "Failed to load notices" });
  }
});
