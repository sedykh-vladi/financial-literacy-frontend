// Numbering matches UX-ITERATIONS.md. Each function runs inside a fresh page.
export const checks = [
  [1,"expenses",390,async () => {
    const { click } = window.qa;
    click(".skip");
    return document.activeElement.id==="app-content"
  }],
  [2,"expenses",390,async () => {
    const { style } = window.qa;
    return parseFloat(style("html").scrollPaddingBottom)>=88
  }],
  [3,"expenses",390,async () => {
    const { $, style } = window.qa;
    $("#amount").focus();
    return style(".amount-field").outlineWidth==="2px"
  }],
  [4,"expenses",390,async () => {
    const { style } = window.qa;
    return style("#save").transitionDuration==="0s" && Array.from(document.styleSheets[0].cssRules).some(r=>r.cssText.includes("prefers-reduced-motion"))
  }],
  [5,"expenses",390,async () => {
    return Array.from(document.styleSheets[0].cssRules).some(r=>r.cssText.includes("forced-colors")&&r.cssText.includes("aria-pressed"))
  }],
  [6,"expenses",390,async () => {
    const { style } = window.qa;
    return style(".overview").fontVariantNumeric==="tabular-nums"
  }],
  [7,"settings",390,async () => {
    const { attr } = window.qa;
    return attr("#profile input","autocomplete")==="name"
  }],
  [8,"settings",390,async () => {
    const { vis, attr } = window.qa;
    return vis("#profile-hint") && attr("#profile input","aria-describedby")==="profile-hint"
  }],
  [9,"expenses",390,async () => {
    const { click, attr, enter } = window.qa;
    enter("#amount","0");click("#save");let err=attr("#amount","aria-invalid");enter("#amount","1");
    return err==="true"&&!attr("#amount","aria-invalid")
  }],
  [10,"loans",390,async () => {
    const { click, enter } = window.qa;
    enter("#loan-amount","0");click("#loan-form button");
    return document.activeElement.id==="loan-amount"
  }],
  [11,"expenses",320,async () => {
    const { $, enter } = window.qa;
    enter("#amount","9999999999,99");
    return $("#amount").scrollWidth<=$("#amount").clientWidth+2
  }],
  [12,"expenses",390,async () => {
    const { attr } = window.qa;
    return attr("#amount","aria-label").includes("рублях")
  }],
  [13,"expenses",390,async () => {
    const { vis, txt, enter } = window.qa;
    enter("#comment","я".repeat(294));
    return txt("#remaining")==="Осталось 6"&&vis("#remaining")
  }],
  [14,"expenses",390,async () => {
    const { vis, enter } = window.qa;
    enter("#comment","Запись");
    return vis(".note-label")
  }],
  [15,"investments",390,async () => {
    const { $$, txt } = window.qa;
    return $$("fieldset.direction input").length===2 && txt("legend").length>0
  }],
  [16,"plan",390,async () => {
    const { txt } = window.qa;
    return txt("#balance").includes("Внесено минус выведено")
  }],
  [17,"history",390,async () => {
    const { style, click } = window.qa;
    click(".transaction-link");
    return style("#transaction-back button").textDecorationLine==="underline"
  }],
  [18,"expenses",390,async () => {
    const { $, style } = window.qa;
    $("#save").disabled=true;
    return style("#save").cursor==="progress"
  }],
  [19,"history",390,async () => {
    const { $$, vis, click, enter } = window.qa;
    enter("#search","кофе");click("#clear-query");
    return !vis("#clear-query")&&$$("#expenses tr").length===45
  }],
  [20,"history",390,async () => {
    const { $, enter } = window.qa;
    enter("#search","кофе");$("#search").dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
    return !$("#search").value&&document.activeElement.id==="search"
  }],
  [21,"history",390,async () => {
    const { vis, click } = window.qa;
    click(".history-controls summary");
    return vis("#filter-help")
  }],
  [22,"settings",390,async () => {
    const { click, attr, enter, wait } = window.qa;
    enter("#profile input","Тест");click("#profile button");let busy=attr("#profile","aria-busy");await wait(()=>!attr("#profile","aria-busy"));
    return busy==="true"
  }],
  [23,"history",390,async () => {
    const { vis, enter } = window.qa;
    enter("#search","неттакойстроки");
    return !vis("#export-history")&&vis("#empty")
  }],
  [24,"history",390,async () => {
    const { vis, attr, enter } = window.qa;
    enter("[name=minAmount]","100");enter("[name=maxAmount]","2");
    return attr("[name=maxAmount]","aria-invalid")==="true"&&vis("#empty")
  }],
  [25,"history",390,async () => {
    const { txt, enter } = window.qa;
    enter("#search","кофе");
    return txt("#export-history").endsWith("11")
  }],
  [26,"expenses",390,async () => {
    const { $, click, txt, enter, wait } = window.qa;
    enter("#amount","12");click("#save");let pending=txt("#save");await wait(()=>!$("#save").disabled);
    return pending==="Сохраняем…"&&txt("#save")==="Записать расход"
  }],
  [27,"history",390,async () => {
    const { click, txt } = window.qa;
    click(".transaction-link");
    return ["Доход","Расход"].includes(txt("#transaction-title"))
  }],
  [28,"plan",390,async () => {
    const { $, click } = window.qa;
    click(".row-menu summary");document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
    return !$(".row-menu").open&&document.activeElement===$(".row-menu summary")
  }],
  [29,"plan",390,async () => {
    const { $, click } = window.qa;
    click(".row-menu summary");click("#balance");
    return !$(".row-menu").open
  }],
  [30,"settings",390,async () => {
    const { vis, click, attr, enter } = window.qa;
    enter("#profile input","  ");click("#profile button");
    return attr("#profile .feedback","data-error")==="true"&&vis("#profile .feedback")
  }],
  [31,"expenses",390,async () => {
    const { click, txt, enter, wait } = window.qa;
    enter("#amount","42");click("#save");await wait(()=>txt("#feedback").includes("42"));
    return txt("#feedback").includes("Записано")
  }],
  [32,"expenses",390,async () => {
    const { click, txt, enter, wait } = window.qa;
    enter("#amount","43");click("#save");await wait(()=>txt("#feedback").includes("43"));enter("#amount","7");
    return !txt("#feedback")
  }],
  [33,"history",390,async () => {
    const { $$, vis, click, enter } = window.qa;
    enter("#search","_____");let shown=vis("#unfilter");click("#unfilter");
    return shown&&!vis("#unfilter")&&$$("#expenses tr").length>=45
  }],
  [34,"plan",390,async () => {
    const { vis, attr } = window.qa;
    return attr("#limits progress","aria-valuetext").includes(" из ")&&!vis("#limits progress[hidden]")
  }],
  [35,"expenses",390,async () => {
    const { click, txt, enter, wait } = window.qa;
    enter("#amount","1 200,50");click("#save");await wait(()=>txt("#feedback").length);
    return txt("#feedback").includes("Записано")
  }],
  [36,"history",390,async () => {
    const { txt, enter } = window.qa;
    enter("[name=minAmount]","55");
    return txt(".history-controls summary").endsWith("1")
  }],
  [37,"history",390,async () => {
    const { vis } = window.qa;
    return vis("[role=search] #search")
  }],
  [38,"history",390,async () => {
    const { style, vis } = window.qa;
    return vis(".search-wrap svg")&&style("#search").paddingLeft==="41px"
  }],
  [39,"history",390,async () => {
    const { $$, enter } = window.qa;
    enter("#search","91337");
    return $$("#expenses tr").length>0
  }],
  [40,"history",390,async () => {
    const { $$, enter } = window.qa;
    enter("#search","кофе 06.11");
    return $$("#expenses tr").length===3
  }],
  [41,"history",390,async () => {
    const { $, click, enter } = window.qa;
    enter("#search","продукты");click("#pin-query");click("#clear-query");click("#pin-query");
    return $("#search").value==="продукты"
  }],
  [42,"history",390,async () => {
    const { $$, $, click, enter } = window.qa;
    enter("[name=minAmount]","50");enter("[name=maxAmount]","200");click("#active-conditions button");
    return $$("#active-conditions button").length===1&&$("[name=maxAmount]").value==="200"
  }],
  [43,"history",390,async () => {
    const { $$, click, attr } = window.qa;
    click("[data-kind=income]");
    return $$("#expenses tr").length===2&&attr("[data-kind=income]","aria-pressed")==="true"
  }],
  [44,"history",390,async () => {
    const { $, enter } = window.qa;
    enter("[name=wholeMonth]","2024-02");
    return $("#history-filters [name=to]").value==="2024-02-29"
  }],
  [45,"history",390,async () => {
    const { $, enter } = window.qa;
    enter("#history-filters [name=from]","2026-11-02");
    return $("#history-filters [name=to]").min==="2026-11-02"
  }],
  [46,"history",390,async () => {
    const { click, enter } = window.qa;
    enter("[name=wholeMonth]","2026-11");let file;HTMLAnchorElement.prototype.click=function(){file=this.download};click("#export-history");
    return file==="history-2026-11-01-2026-11-30.csv"
  }],
  [47,"history",390,async () => {
    const { $, click } = window.qa;
    click(".transaction-link");$("#transaction-card").close();
    return document.activeElement.matches(".transaction-link")
  }],
  [48,"history",390,async () => {
    const { $, click, attr } = window.qa;
    click("[data-sort^=largest]");
    return attr("th:last-child","aria-sort")==="descending"&&$("[name=order]").value==="largest"
  }],
  [49,"history",390,async () => {
    const { attr } = window.qa;
    return !!document.getElementById(attr(".kind-filter","aria-controls"))
  }],
  [50,"history",390,async () => {
    const { $, click } = window.qa;
    click(".history-controls summary");click("#history-filters [type=submit]");
    return !$(".history-controls").open&&document.activeElement.matches(".transaction-link")
  }],
  [51,"history",390,async () => {
    const { $, vis } = window.qa;
    $("#search").focus();
    return vis("#search-tips")
  }],
  [52,"history",390,async () => {
    const { $$, enter } = window.qa;
    enter("#search","91 337 ₽");
    return $$("#expenses tr").length===1
  }],
  [53,"history",390,async () => {
    document.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyK",ctrlKey:true}));
    return document.activeElement.id==="search"
  }],
  [54,"history",390,async () => {
    const { click } = window.qa;
    click("#find-link");
    return document.activeElement.id==="search"
  }],
  [55,"history",390,async () => {
    const { txt } = window.qa;
    return txt(".shortcuts-help").includes("⌘ + K")
  }],
  [56,"history",390,async () => {
    const { $$, enter } = window.qa;
    enter("#search","кофё");
    return $$("#expenses tr").length===11
  }],
  [57,"expenses",390,async () => {
    const { style } = window.qa;
    return style(".entry-panel").getPropertyValue("--paper").trim()==="#fff"
  }],
  [58,"settings",390,async () => {
    const { style, enter } = window.qa;
    enter("#theme","dark","change");
    return style("html").colorScheme==="dark"&&localStorage.getItem("finance.theme")==="dark"
  }],
  [59,"settings",390,async () => {
    const { $ } = window.qa;
    return $("#theme").value==="system"&&document.documentElement.dataset.theme==="light"
  }],
  [60,"charts",390,async () => {
    const { style, enter } = window.qa;
    enter("#theme","dark","change");
    return style(".selected .bar").backgroundColor==="rgb(179, 193, 255)"
  }],
  [61,"loans",390,async () => {
    const { style } = window.qa;
    return style("#loan-form button").minHeight==="52px"
  }],
  [62,"expenses",390,async () => {
    const { $ } = window.qa;
    return getComputedStyle($(".shortcut[aria-pressed=true]"),"::after").content.includes("✓")
  }],
  [63,"expenses",390,async () => {
    const { style } = window.qa;
    return style(".entry-panel").containerType==="inline-size"
  }],
  [64,"expenses",390,async () => {
    const { style } = window.qa;
    return style("h1").overflowWrap==="anywhere"
  }],
  [65,"plan",390,async () => {
    return document.title==="План · Мои финансы"
  }],
  [66,"history",390,async () => {
    const { txt, enter } = window.qa;
    enter("#search","кофе");
    return txt("#history-count").includes("11 из")
  }],
  [67,"expenses",390,async () => {
    const { $$ } = window.qa;
    return $$("#recent [role=listitem]").length===4
  }],
  [68,"expenses",390,async () => {
    const { $, click, enter } = window.qa;
    enter("#amount","91");click(".kinds a[href=\'#incomes\']");let empty=!$("#amount").value;enter("#amount","24");click(".kinds a[href=\'#expenses\']");
    return empty && $("#amount").value==="91"
  }],
  [69,"expenses",390,async () => {
    const { $$ } = window.qa;
    return $$(".entry-main input[name=amount]").every(el=>el.enterKeyHint==="done")
  }],
  [70,"expenses",390,async () => {
    const { txt, enter } = window.qa;
    enter("#amount","190");
    return txt("#save").includes("190")
  }],
  [71,"expenses",390,async () => {
    const { $$, $ } = window.qa;
    return $$("#entry-layout h1").length===1&&$("#new-expense").tagName==="H2"
  }],
  [72,"history",390,async () => {
    const { $$ } = window.qa;
    return $$("#expenses tr.new-day").length>=5
  }],
  [73,"settings",390,async () => {
    const { vis, txt, wait } = window.qa;
    await wait(()=>txt("#last-sync").includes("Последняя"));
    return vis("#last-sync")
  }],
  [74,"history",390,async () => {
    const { $, click } = window.qa;
    click(".transaction-link");click("#related");
    return !$("#transaction-card").open&&!!$("#history-filters [name=category]").value
  }],
  [75,"history",390,async () => {
    const { $, vis, click, enter } = window.qa;
    enter("#history-filters [name=category]","groceries");click("#add-related");
    return $("#category").value==="groceries"&&vis("#amount")
  }],
  [76,"expenses",390,async () => {
    const { $ } = window.qa;
    return $("#app-content").firstElementChild.id==="sync-status"
  }],
  [77,"plan",390,async () => {
    const { vis, txt } = window.qa;
    return vis(".allocation-bar") && txt("#balance small").includes("%")
  }],
  [78,"plan",390,async () => {
    const { $, vis, click, wait } = window.qa;
    click("#month-next"); await wait(()=>!$("#balance progress"));click(".distribution summary");
    return !vis("#allocate-rest")
  }],
  [79,"plan",390,async () => {
    const { click, txt, enter } = window.qa;
    click(".distribution summary");enter("#allocation input[name=amount]","900000");
    return txt("#allocation-note").startsWith("Не хватит")
  }],
  [80,"plan",390,async () => {
    const {dailyAllowance:d}=await import("/planning.js");
    return d(9000,"2024-02","2024-02-27")===3000 && d(9,"2024-02","2024-03-01")===null
  }],
  [81,"plan",390,async () => {
    const { $$ } = window.qa;
    const a=$$("#limits .limit-heading");
    return a.length>1 && a.every((r,i)=>!r.textContent.includes("Сверх") || i===0 || a[i-1].textContent.includes("Сверх"))
  }],
  [82,"plan",390,async () => {
    const { $, click, txt } = window.qa;
    click(".limit-name");
    return document.activeElement=== $("#allocation input[name=amount]") && $("#allocation select").selectedOptions[0].textContent===txt(".limit-name")
  }],
  [83,"plan",390,async () => {
    const { txt } = window.qa;
    return txt("#balance").includes("Сохранено за месяц · ")
  }],
  [84,"plan",390,async () => {
    const { $$, vis, click } = window.qa;
    click(".math summary");
    return vis(".math p") && $$(".math p").length===3
  }],
  [85,"plan",320,async () => {
    const { $, click, wait } = window.qa;
    click("#plan-next");await wait(()=>!$("#balance progress"));
    return $("#month").value==="2026-12"
  }],
  [86,"plan",390,async () => {
    const { $ } = window.qa;
    const {priorMonth}=await import("/planning.js");
    return priorMonth("2026-01")==="2025-12" && priorMonth($("#month").value)==="2026-10"
  }],
  [87,"plan",390,async () => {
    const { $$, vis, click, txt, wait } = window.qa;
    click("#plan-next");await wait(()=>vis("#copy-limits"));window.confirm=()=>true;click("#copy-limits");await wait(()=>txt("#copy-result"));
    return !vis("#copy-limits") && $$("#limits .finance-line").length>1 && txt("#copy-result").includes("добавлены")
  }],
  [88,"plan",390,async () => {
    const { $$, vis, txt } = window.qa;
    const count=$$("#limits .limit-heading .negative").length;
    return count ? txt(".over-jump").includes(String(count)) : !vis(".over-jump")
  }],
  [89,"history",320,async () => {
    const { click, txt } = window.qa;
    click(".kind-filter button:last-child");
    return txt("#flow div:nth-child(2) b")==="0 ₽" && txt("#flow b")===txt("#flow div:last-child b")
  }],
  [90,"history",390,async () => {
    const { vis, click, txt } = window.qa;
    const ok=txt("#checks").includes("Максимум");click(".kind-filter button:last-child");
    return ok && !vis("#checks")
  }],
  [91,"history",390,async () => {
    const { $$, $, click, enter } = window.qa;
    enter("#search","кофе");click("#expenses button");click("#same-note");
    return $("#search").value.length>=4 && !$("#transaction-card").open && $$("#expenses tr").length>0
  }],
  [92,"history",390,async () => {
    const { $$, txt, enter } = window.qa;
    enter("select[name=frequency]","repeat");
    return txt("#active-conditions").includes("Похожие") && $$("#expenses tr").length<45
  }],
  [93,"expenses",390,async () => {
    const { $, click, txt, enter } = window.qa;
    enter("#amount","12,45");click("[data-op]");enter("#amount",$("#amount").value+"7,55-2");
    return txt("#save").includes("18 ₽")
  }],
  [94,"expenses",390,async () => {
    const { $, vis, click, enter } = window.qa;
    enter("#amount","100");click("#split");enter("#people","3");click("#use-share");
    return $("#amount").value==="33,33" && !vis("#split-controls")
  }],
  [95,"incomes",390,async () => {
    const { $, vis, click, enter, wait } = window.qa;
    enter("#amount","22");$("#category").focus();enter("#category","new","change");click("#catalog-back");await wait(()=>vis("#amount"));
    return $("#amount").value==="22" && $("#catalog select").value==="income"
  }],
  [96,"investments",390,async () => {
    const { $$, vis, click, txt, enter, wait } = window.qa;
    enter("#investment input[name=label]","Счёт тест");enter("#investment input[name=amount]","45");click("#investment button");await wait(()=>vis("#account-view"));enter("#account-view","Счёт тест","change");await wait(()=>txt("#movements").includes("Счёт тест") && $$("#movements .finance-line").length===1);
    return txt("#invest-total").includes("45")
  }],
  [97,"investments",390,async () => {
    const { vis, click, txt, enter, wait } = window.qa;
    enter("#investment input[name=amount]","50");click("#investment button");await wait(()=>vis("#invest-total .figure"));
    return txt("#invest-total").includes("Выводы")
  }],
  [98,"investments",390,async () => {
    const { vis, click, txt, enter, wait } = window.qa;
    enter("#investment input[name=amount]","55");click("#investment button");await wait(()=>vis("#movements .credit"));
    return txt("#movements .credit").startsWith("+")
  }],
  [99,"loans",390,async () => {
    const { $, vis, click, txt, enter, wait } = window.qa;
    $("#loan-create").open=true;enter("#loan-amount","100");click("#loan-form button");await wait(()=>vis("#repay") && $("#payment-loan").selectedOptions[0].dataset.balance==="10000");enter("#payment-amount","50");enter("#payment-interest","10");
    return txt("#after-payment").includes("60,00")
  }],
  [100,"investments",390,async () => {
    const { $, vis, click, enter, wait } = window.qa;
    enter("#investment input[name=amount]","100");click("#investment button");await wait(()=>vis("#account-view") && !$("#investment input[name=amount]").value);const v=$("#account-view").options[1].value;enter("#account-view",v,"change");
    return $("#investment input[name=label]").value===v
  }],
  [101,"charts",390,async () => {
    const { $, vis, click } = window.qa;
    click(".chart .slice-label");const key=$(".chart select").value;click(".chart-inspect");
    return vis("#history-screen") && $("#history-filters [name=category]").value===key && $("#history-filters [name=kind]").value==="expense"
  }],
  [102,"history",390,async () => {
    const { vis, click, enter } = window.qa;
    click("#csv-info summary");const ok=vis("#csv-scope");enter("#search","пусто_807711");
    return ok && !vis("#csv-scope")
  }],
  [103,"charts",390,async () => {
    const { $$ } = window.qa;
    return $$(".chart-ring").every(e=>e.getAttribute("aria-label").includes("₽") && e.getAttribute("role")==="img")
  }],
  [104,"settings",390,async () => {
    const { $, click, txt, wait } = window.qa;
    click("#retry-sync");await wait(()=>!$("#retry-sync").disabled);
    return txt("#queue-info").includes("Отклонено")
  }],
  [105,"expenses",390,async () => {
    const { $, click } = window.qa;
    const initial=$("#date").value;click("#moment summary");click("#quick-day button:last-child");
    return Date.parse(initial)-Date.parse($("#date").value)===86400000 && !$("#moment").open
  }],
  [106,"plan",390,async () => {
    const { $, vis, click } = window.qa;
    click("#sources summary");click("#sources button");const ok=vis("#cancel-source");click("#cancel-source");
    return ok && !vis("#cancel-source") && !$("#expected input").value
  }],
  [107,"plan",390,async () => {
    const { txt } = window.qa;
    return txt(".actual-label")==="По операциям" && txt(".actual-label + .figure").includes("Доходы")
  }],
  [108,"plan",390,async () => {
    const { $, vis, click, wait } = window.qa;
    click("#plan-prev");await wait(()=>vis("#plan-now"));click("#plan-now");await wait(()=>!vis("#plan-now"));
    return $("#month").value===new Date().toLocaleDateString("sv-SE").slice(0,7)
  }],
  [109,"expenses",390,async () => {
    const { vis, enter } = window.qa;
    const automatic=vis("#auto-pick");enter("#category","home","change");
    return automatic && !vis("#auto-pick")
  }],
  [110,"expenses",320,async () => {
    const { $$, enter } = window.qa;
    enter("#amount","25");
    return $$(".entry-tools button").every(b=>b.offsetWidth>=44 && b.offsetHeight>=44)
  }],
  [111,"expenses",390,async () => {
    const { style } = window.qa;
    return style(".entry-panel").backgroundColor==="rgb(255, 255, 255)" && style("#amount").backgroundColor.endsWith(", 0)")
  }],
  [112,"expenses",320,async () => {
    const { vis, txt } = window.qa;
    return vis("#auto-pick") && /[1-9]/.test(txt("#auto-pick"))
  }],
  [113,"history",390,async () => {
    const { $, vis, click } = window.qa;
    click("#csv-info summary");
    return vis("#csv-scope")&&Math.abs($("#history-count").getBoundingClientRect().y-$("#export-history").getBoundingClientRect().y)<16
  }],
  [114,"plan",320,async () => {
    const { $ } = window.qa;
    return $(".row-menu summary").offsetHeight>=44 && $("#plan-prev").offsetWidth>=44
  }],
  [115,"expenses",390,async () => {
    const { $, vis, click, wait } = window.qa;
    click("[data-flow=income]");await wait(()=>vis("#history-screen"));
    return $("#history-filters [name=from]").value==="2026-11-01" && $("#history-filters [name=kind]").value==="income"
  }],
  [116,"charts",390,async () => {
    const { vis, click } = window.qa;
    click(".chart-tabs button:last-child");
    return vis(".chart:last-child")&&!vis(".chart:first-child")
  }],
  [117,"loans",390,async () => {
    const { vis, click, txt, enter, wait } = window.qa;
    enter("#loan-amount","90");click("#loan-form button");await wait(()=>vis("#payment-amount"));enter("#payment-amount","30");enter("#payment-interest","40");click("#payment-form button[type=submit]");
    return document.activeElement.id==="payment-interest" && txt("#loan-feedback").includes("превышать")
  }],
  [118,"expenses",390,async () => {
    const { $, vis, enter } = window.qa;
    $("#amount").focus();const hint=vis("#math-help");enter("#amount","9");
    return hint && !vis("#math-help")
  }],
  [119,"history",390,async () => {
    const { vis, click, txt, enter } = window.qa;
    click(".transaction-link");click("#transaction-actions summary");click("#edit-transaction");enter("#amount","85-3");
    return vis("#calculation") && txt("#calculation").includes("82,00")
  }],
  [120,"charts",390,async () => {
    const { $, vis, click, wait } = window.qa;
    click(".chart .slice-label");const key=$(".chart select").value;click(".chart-inspect");click("#back-chart");await wait(()=>vis("#charts-screen"));
    return $(".chart select").value===key
  }],
  [121,"expenses",390,async () => {
    const { vis, txt, enter } = window.qa;
    enter("#date","2026-11-02");enter("#category","groceries","change");enter("#amount","120");
    return vis("#limit-preview") && txt("#limit-preview").includes("% лимита")
  }],
  [122,"charts",390,async () => {
    const { $, vis, click } = window.qa;
    click(".trend-open");const a=$("#history-filters [name=from]").value;
    return !!a && $("#history-filters [name=to]").value===a && vis("#expenses")
  }],
  [123,"history",390,async () => {
    const { vis, click, enter } = window.qa;
    enter("#history-filters [name=from]","2026-11-30");enter("#history-filters [name=to]","2026-11-01");const ok=vis("#swap-bounds");click("#swap-bounds");
    return ok && vis("#expenses") && !vis("#swap-bounds")
  }],
  [124,"history",390,async () => {
    const { $, enter } = window.qa;
    const h=$("#expenses tr").offsetHeight;enter("#density","compact","change");
    return $("#expenses tr").offsetHeight<h && $("#expenses tr").offsetHeight>=44
  }],
  [125,"loans",390,async () => {
    const { $, vis, click, attr, enter, wait } = window.qa;
    $("#loan-create").open=true;enter("#loan-amount","140");click("#loan-form button");await wait(()=>vis("#loan-list progress"));
    return $("#loan-list progress").max===14000 && attr("#loan-list progress","aria-valuetext").includes("из")
  }],
  [126,"expenses",390,async () => {
    const { vis, click, enter } = window.qa;
    enter("#amount","10");const ok=vis("#split");click("#show-math");
    return ok && !vis("#split")
  }],
  [127,"history",390,async () => {
    const { $, click } = window.qa;
    let question="";window.confirm=q=>{question=q;
    return false};click(".transaction-link");click("#transaction-actions summary");click("#delete-transaction");
    return question.includes("₽") && question.includes("2026") && $("#transaction-card").open
  }],
  [128,"history",390,async () => {
    const { vis, click, txt, enter } = window.qa;
    click(".history-controls summary");enter("select[name=frequency]","repeat");
    return vis("#frequency-help") && txt("#frequency-help").includes("Период")
  }],
  [129,"expenses",390,async () => {
    const { $ } = window.qa;
    const m=await (await fetch("/manifest.webmanifest")).json();
    return m.shortcuts.length===4 && m.shortcuts.every(a=>$(".kinds a[href=\""+a.url.slice(1)+"\"]"))
  }],
  [130,"charts",390,async () => {
    const { txt } = window.qa;
    return txt(".trend-description").includes("Максимум") && txt(".trend-description").includes("2026")
  }],
];
