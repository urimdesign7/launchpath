(() => {
  // Pure-JS OOXML (.pptx) generator using uncompressed PKZIP (STORE + CRC32)
  const crcTable = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildZip(files) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const f of files) {
      const nameBytes = enc.encode(f.name);
      const data = typeof f.content === "string" ? enc.encode(f.content) : f.content;
      const crc = crc32(data);

      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8
      lv.setUint16(8, 0, true); // STORE
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      localParts.push(lh, data);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      centralParts.push(ch);
      offset += lh.length + data.length;
    }

    const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, eocd], {
      type: "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    });
  }

  function escXml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function textShape(id, x, y, cx, cy, text, opts = {}) {
    const sz = opts.sz || 1500;
    const bold = opts.bold ? ' b="1"' : "";
    const color = opts.color || "13201B";
    const fill = opts.fill
      ? `<a:solidFill><a:srgbClr val="${opts.fill}"/></a:solidFill>`
      : "<a:noFill/>";
    const ln = opts.border
      ? `<a:ln w="12700"><a:solidFill><a:srgbClr val="${opts.border}"/></a:solidFill></a:ln>`
      : "<a:ln><a:noFill/></a:ln>";
    const geom = opts.round ? "roundRect" : "rect";
    const anchor = opts.anchor || "t";
    const algn = opts.center ? ' algn="ctr"' : "";
    const paragraphs = Array.isArray(text) ? text : [text];

    const pXml = paragraphs
      .map(
        (line) => `<a:p>
          <a:pPr${algn} spaceAfter="80000"/>
          <a:r>
            <a:rPr lang="ko-KR" sz="${sz}"${bold} dirty="0">
              <a:solidFill><a:srgbClr val="${color}"/></a:solidFill>
              <a:latin typeface="Malgun Gothic"/><a:ea typeface="Malgun Gothic"/>
            </a:rPr>
            <a:t>${escXml(line)}</a:t>
          </a:r>
        </a:p>`
      )
      .join("");

    return `<p:sp>
      <p:nvSpPr><p:cNvPr id="${id}" name="Shape${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
      <p:spPr>
        <a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
        <a:prstGeom prst="${geom}"><a:avLst/></a:prstGeom>
        ${fill}${ln}
      </p:spPr>
      <p:txBody>
        <a:bodyPr anchor="${anchor}" lIns="182880" rIns="182880" tIns="137160" bIns="137160"/>
        <a:lstStyle/>
        ${pXml}
      </p:txBody>
    </p:sp>`;
  }

  function slideXml(slide, idx, total) {
    const isDark = Boolean(slide.dark);
    const bgHex = isDark ? "0B2520" : "FFFFFF";
    const topFill = isDark ? "103831" : "F2F6F4";
    const topText = isDark ? "8BE0D3" : "0B5A54";

    let shapes = [];
    let sid = 2;

    // Header bar
    shapes.push(
      textShape(sid++, 0, 0, 9144000, 540000, `${slide.tag || ""}   |   ${idx + 1} / ${total}`, {
        sz: 1050,
        bold: true,
        color: topText,
        fill: topFill,
        anchor: "ctr"
      })
    );

    if (slide.layout === "cover") {
      shapes.push(
        textShape(sid++, 540000, 1100000, 4800000, 2600000, [slide.title, "", slide.subtitle || ""], {
          sz: 2400,
          bold: true,
          color: "FFFFFF",
          anchor: "ctr"
        })
      );
      const statLines = (slide.stats || []).map((st) => `${st.label}: ${st.value}`);
      shapes.push(
        textShape(sid++, 5600000, 1200000, 3000000, 2600000, statLines, {
          sz: 1300,
          color: "E0F2EF",
          fill: "133C34",
          border: "1F5E52",
          round: true,
          anchor: "ctr"
        })
      );
    } else if (slide.layout === "closing") {
      const pillLine = (slide.pills || []).join("   •   ");
      shapes.push(
        textShape(sid++, 900000, 1200000, 7344000, 2600000, [slide.title, "", slide.subtitle || "", "", pillLine], {
          sz: 2200,
          bold: true,
          color: "FFFFFF",
          center: true,
          anchor: "ctr"
        })
      );
    } else if (slide.layout === "kpi" && Array.isArray(slide.kpis)) {
      shapes.push(
        textShape(sid++, 457200, 680000, 8229600, 560000, slide.title, {
          sz: 2100,
          bold: true,
          color: "13201B"
        })
      );
      slide.kpis.slice(0, 4).forEach((k, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 457200 + col * 4200000;
        const y = 1360000 + row * 1350000;
        shapes.push(
          textShape(sid++, x, y, 4000000, 1180000, [k.label, k.value, k.sub], {
            sz: 1400,
            bold: true,
            color: "13201B",
            fill: k.accent ? "E8F6F4" : "F7FAF9",
            border: k.accent ? "0F766E" : "D8E4DE",
            round: true,
            anchor: "ctr"
          })
        );
      });
      if (slide.bottomNote) {
        shapes.push(
          textShape(sid++, 457200, 4200000, 8229600, 550000, slide.bottomNote, {
            sz: 1150,
            bold: true,
            color: "78350F",
            fill: "FEF6E6",
            border: "F4D69C",
            round: true,
            anchor: "ctr"
          })
        );
      }
    } else if (slide.layout === "roadmap" && Array.isArray(slide.stages)) {
      shapes.push(
        textShape(sid++, 457200, 680000, 8229600, 560000, slide.title, {
          sz: 2100,
          bold: true,
          color: "13201B"
        })
      );
      slide.stages.slice(0, 3).forEach((st, i) => {
        const x = 457200 + i * 2800000;
        shapes.push(
          textShape(sid++, x, 1420000, 2600000, 2500000, [st.badge, st.title, "", st.desc], {
            sz: 1250,
            color: "13201B",
            fill: "F7FAF9",
            border: "0F766E",
            round: true
          })
        );
      });
      if (slide.bottomNote) {
        shapes.push(
          textShape(sid++, 457200, 4200000, 8229600, 550000, slide.bottomNote, {
            sz: 1150,
            bold: true,
            color: "78350F",
            fill: "FEF6E6",
            border: "F4D69C",
            round: true,
            anchor: "ctr"
          })
        );
      }
    } else {
      shapes.push(
        textShape(sid++, 457200, 680000, 8229600, 560000, slide.title, {
          sz: 2100,
          bold: true,
          color: "13201B"
        })
      );
      if (slide.callout) {
        shapes.push(
          textShape(sid++, 457200, 1380000, 3200000, 3100000, [slide.kicker || "", "", slide.callout, "", slide.calloutFoot || ""], {
            sz: 1300,
            bold: true,
            color: "FFFFFF",
            fill: "0F766E",
            round: true,
            anchor: "ctr"
          })
        );
        const rightLines = (slide.bullets || []).map((b, i) => `0${i + 1}. ${b}`);
        shapes.push(
          textShape(sid++, 3850000, 1380000, 4836800, 3100000, rightLines, {
            sz: 1300,
            color: "13201B",
            fill: "F6F9F8",
            border: "DCE6E1",
            round: true
          })
        );
      } else {
        shapes.push(
          textShape(sid++, 457200, 1380000, 8229600, 3100000, slide.bullets || [], {
            sz: 1400,
            color: "13201B",
            fill: "F6F9F8",
            border: "DCE6E1",
            round: true
          })
        );
      }
    }

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
       xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:solidFill><a:srgbClr val="${bgHex}"/></a:solidFill>
        <a:effectLst/>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${shapes.join("\n      ")}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
  }

  window.exportBusinessPlanPptx = function (slides, filename = "launchpath-pitch-deck.pptx") {
    const files = [];

    const slideOverrides = slides
      .map(
        (_, i) =>
          `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
      )
      .join("");

    files.push({
      name: "[Content_Types].xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slideOverrides}
</Types>`
    });

    files.push({
      name: "_rels/.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
    });

    const sldIdLst = slides
      .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
      .join("");

    files.push({
      name: "ppt/presentation.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
                xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIdLst}</p:sldIdLst>
  <p:sldSz cx="9144000" cy="5143500" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
    });

    const presRels = slides
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
      )
      .join("");

    files.push({
      name: "ppt/_rels/presentation.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${presRels}
</Relationships>`
    });

    files.push({
      name: "ppt/slideMasters/slideMaster1.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`
    });

    files.push({
      name: "ppt/slideMasters/_rels/slideMaster1.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`
    });

    files.push({
      name: "ppt/slideLayouts/slideLayout1.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`
    });

    files.push({
      name: "ppt/slideLayouts/_rels/slideLayout1.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`
    });

    files.push({
      name: "ppt/theme/theme1.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="LaunchPath">
  <a:themeElements>
    <a:clrScheme name="LaunchPath">
      <a:dk1><a:srgbClr val="13201B"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="0B5A54"/></a:dk2>
      <a:lt2><a:srgbClr val="F6F8F7"/></a:lt2>
      <a:accent1><a:srgbClr val="0F766E"/></a:accent1>
      <a:accent2><a:srgbClr val="B45309"/></a:accent2>
      <a:accent3><a:srgbClr val="4B5D55"/></a:accent3>
      <a:accent4><a:srgbClr val="E0F2EF"/></a:accent4>
      <a:accent5><a:srgbClr val="0F766E"/></a:accent5>
      <a:accent6><a:srgbClr val="13201B"/></a:accent6>
      <a:hlink><a:srgbClr val="0F766E"/></a:hlink>
      <a:folHlink><a:srgbClr val="0B5A54"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="LaunchPath">
      <a:majorFont><a:latin typeface="Malgun Gothic"/><a:ea typeface="Malgun Gothic"/><a:cs typeface="Malgun Gothic"/></a:majorFont>
      <a:minorFont><a:latin typeface="Malgun Gothic"/><a:ea typeface="Malgun Gothic"/><a:cs typeface="Malgun Gothic"/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="LaunchPath"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>`
    });

    slides.forEach((slide, i) => {
      files.push({
        name: `ppt/slides/slide${i + 1}.xml`,
        content: slideXml(slide, i, slides.length)
      });
      files.push({
        name: `ppt/slides/_rels/slide${i + 1}.xml.rels`,
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`
      });
    });

    const blob = buildZip(files);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };
})();
