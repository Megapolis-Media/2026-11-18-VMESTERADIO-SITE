function portalTables(r){const mode=x=>x==='radio'?'Радиопрогулка':'Заезд на время',blocks={hero:'Главный экран',archive:'Аудиоархив','tv-report':'Отчётное видео',prize:'Розыгрыш',guests:'Программа',chat:'Чат',leaders:'Руководители',requests:'Заказ песни',stars:'Звёзды',quiz:'Тест',game:'Игра',footer:'Подвал'};return [
{name:'Заявки',title:'Заявки и музыкальные пожелания',headers:['Форма','Получено','Обработано'],rows:(r.submissions||[]).map(x=>[x.kind==='prize'?'Розыгрыш':'Заказ песни',x.count,x.done])},
{name:'Блоки',title:'Вовлечённость по блокам',headers:['Блок','Посетители','Просмотры','Действия','Время, с'],rows:(r.blocks||[]).map(b=>[blocks[b.block]||b.block,b.visitors,b.views,b.clicks,b.seconds])},
{name:'Снежный спуск',title:'Снежный спуск · два режима',headers:['Режим','Игроки','Заезды','Завершено','Время, с','Рекорд'],rows:(r.runs||[]).map(g=>[mode(g.mode),g.players,g.runs,g.finished,g.seconds,g.bestScore])},
{name:'Рейтинг',title:'Рейтинг игроков',headers:['Игрок','Режим','Заезды','Время, с','Рекорд','Дистанция, м'],rows:(r.ranking||[]).map(g=>['Игрок '+g.player,mode(g.mode),g.runs,g.seconds,g.bestScore,g.distance])},
{name:'Чат',title:'Чат и работа редакции',headers:['Статус','Сообщения','Редакция','С картинками'],rows:(r.chat||[]).map(c=>[{pending:'На проверке',published:'Опубликованы',rejected:'Скрыты'}[c.status],c.messages,c.official,c.images])}
]}
const metrics = [
  ['visitors', 'Уникальные посетители'], ['visits', 'Посещения'],
  ['listeners', 'Уникальные слушатели'], ['liveListeners', 'Слушатели прямого эфира'],
  ['demoListeners', 'Слушатели демозаписи'], ['plays', 'Запуски воспроизведения'],
  ['listenSeconds', 'Время прослушивания, с'], ['players', 'Уникальные игроки'],
  ['rounds', 'Начатые раунды'], ['finished', 'Завершённые раунды'],
  ['gameSeconds','Время в игре, с'], ['wins', 'Победы'], ['messages', 'Сообщения в чате']
];
const gameMetrics = metrics.filter(([key]) => ['players', 'rounds', 'finished', 'wins'].includes(key));
const gameTitles = {descent:'Большой спуск', hunt:'Съедобный маршрут', grill: 'Жаркая смена', quiz: 'Новогодний тест'};
const integer = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 0});
const safeNumber = value => Number.isFinite(Number(value)) ? Math.max(0, Math.round(Number(value))) : 0;
const isoDay = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value : '';
const localDate = iso => isoDay(iso) ? iso.split('-').reverse().join('.') : '';
const gameName = key => gameTitles[key] || 'Игра';
function period(report) {
  const left = localDate(report.from);
  const right = localDate(report.to);
  if (left && right) return left === right ? left : left + ' – ' + right;
  if (left) return 'С ' + left;
  if (right) return 'По ' + right;
  return 'За весь период';
}

function csvReport(report) {
  const header = ['Раздел', 'Период / игра', ...metrics.map(([,label]) => label)];
  const row = (type, label, values, fields = metrics) => [type, label, ...metrics.map(([key]) =>
    fields.some(([included]) => included === key) ? safeNumber(values[key]) : ''
  )];
  const rows = [header, row('Итого', period(report), report.totals),
    ...report.days.map(day => row('День', isoDay(day.day), day)),
    ...report.games.map(game => row('Игра', gameName(game.game), game, gameMetrics))];
  for(const table of portalTables(report)){rows.push([], [table.title],table.headers,...table.rows)}
  const escaped = rows.map(items => items.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(';'));
  return new Blob(['\ufeff', escaped.join('\r\n'), '\r\n'], {type:'text/csv;charset=utf-8'});
}

const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const mainNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relationshipNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageNS = 'http://schemas.openxmlformats.org/package/2006';
const xmlText = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const column = index => String.fromCharCode(65 + index);

function worksheet({title, subtitle, headers, rows, widths, dateColumn = false}) {
  const lastCol = column(headers.length - 1);
  const asCell = (value, address, style) => typeof value === 'number'
    ? '<c r="' + address + '" s="' + style + '"><v>' + value + '</v></c>'
    : '<c r="' + address + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + xmlText(value) + '</t></is></c>';
  const asRow = (values, number, height, styles) => '<row r="' + number + '" ht="' + height +
    '" customHeight="1">' + values.map((value,i) => asCell(value, column(i)+number, styles(i,value))).join('') + '</row>';
  const last = Math.max(4, 4 + rows.length);
  const sheetRows = [
    asRow([title], 1, 38, () => 1),
    asRow([subtitle], 2, 26, () => 2),
    asRow(headers, 4, 45, () => 3),
    ...rows.map((values,i) => asRow(values, i+5, 26, (col,value) => col===0 && dateColumn ? 5 : typeof value === 'number' ? 4 : 0))
  ];
  return xmlHeader + '<worksheet xmlns="' + mainNS + '">' +
    '<dimension ref="A1:' + lastCol + last + '"/><sheetViews><sheetView workbookViewId="0" showGridLines="0">' +
    '<pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="19"/><cols>' + widths.map((w,i) =>
      '<col min="' + (i+1) + '" max="' + (i+1) + '" width="' + w + '" customWidth="1"/>'
    ).join('') + '</cols><sheetData>' + sheetRows.join('') + '</sheetData>' +
    '<autoFilter ref="A4:' + lastCol + last + '"/>' +
    '<mergeCells count="2"><mergeCell ref="A1:' + lastCol + '1"/><mergeCell ref="A2:' + lastCol + '2"/></mergeCells>' +
    '<pageMargins left=".35" right=".35" top=".6" bottom=".6" header=".2" footer=".2"/></worksheet>';
}

function workbookStyles() {
  const font = (size,color,bold=false) => '<font>' + (bold?'<b/>':'') + '<sz val="' + size + '"/><color rgb="FF' + color + '"/><name val="Aptos"/></font>';
  const fill = color => '<fill><patternFill patternType="solid"><fgColor rgb="FF' + color + '"/><bgColor indexed="64"/></patternFill></fill>';
  return xmlHeader + '<styleSheet xmlns="' + mainNS + '"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd.mm.yyyy"/></numFmts><fonts count="4">' +
    [font(11,'192437'), font(19,'FFFFFF',true), font(11,'324365'), font(11,'FFFFFF',true)].join('') + '</fonts>' +
    '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    fill('133DBC') + fill('E8EEFF') + fill('293B55') + '</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">' +
    [[0,0,0],[1,2,0],[2,3,0],[3,4,0],[0,0,3],[0,0,164]].map(([fontId,fillId,numFmtId],i) =>
      '<xf xfId="0" fontId="' + fontId + '" fillId="' + fillId + '" numFmtId="' + numFmtId + '" borderId="0" applyFill="1" applyFont="1" applyAlignment="1" applyNumberFormat="1">' +
      '<alignment vertical="center" horizontal="' + (i===4?'right':'left') + '" indent="1"' + (i===3?' wrapText="1"':'') + '/></xf>'
    ).join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}

async function workbookReport(report) {
  const sheets = [
    {name:'Сводка',title:'Вместе Радио · Сводка',subtitle:period(report),headers:['Показатель','Значение'],
      rows:metrics.map(([key,label])=>[label,safeNumber(report.totals[key])]),widths:[40,25]},
    {name:'По дням',title:'Аудитория и действия по дням',subtitle:period(report) + ' · даты по Москве',headers:['Дата',...metrics.map(([,label])=>label)],
      dateColumn:true, rows:report.days.map(day=>[isoDay(day.day) ? Date.parse(day.day+'T00:00:00Z')/86400000+25569 : '',...metrics.map(([key])=>safeNumber(day[key]))]),widths:[17,...metrics.map(()=>24)]},
    {name:'Игры',title:'Участие в играх',subtitle:period(report),headers:['Игра',...gameMetrics.map(([,label])=>label)],
      rows:report.games.map(game=>[gameName(game.game),...gameMetrics.map(([key])=>safeNumber(game[key]))]),widths:[30,24,24,24,17]}
  ];
  sheets.push(...portalTables(report).map(t=>({name:t.name,title:t.title,subtitle:period(report),headers:t.headers,rows:t.rows,widths:t.headers.map((_,i)=>i?23:32)})));
  return workbookSheets(sheets);
}
export async function workbookSheets(sheets){
  const {default: Zip} = await import('./report-zip.mjs');
  const zip = new Zip();
  const relation = (id,type,target) => '<Relationship Id="rId'+id+'" Type="'+relationshipNS+'/'+type+'" Target="'+target+'"/>';
  const relationships = body => xmlHeader+'<Relationships xmlns="'+packageNS+'/relationships">'+body+'</Relationships>';
  const override = (path,type) => '<Override PartName="/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+type+'+xml"/>';
  zip.file('[Content_Types].xml', xmlHeader + '<Types xmlns="'+packageNS+'/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    override('xl/workbook.xml','sheet.main') + override('xl/styles.xml','styles') +
    sheets.map((_,i)=>override('xl/worksheets/sheet'+(i+1)+'.xml','worksheet')).join('') + '</Types>');
  zip.file('_rels/.rels', relationships(relation(1,'officeDocument','xl/workbook.xml')));
  zip.file('xl/workbook.xml', xmlHeader + '<workbook xmlns="'+mainNS+'" xmlns:r="'+relationshipNS+'"><bookViews><workbookView/></bookViews><sheets>'+
    sheets.map(({name},i)=>'<sheet name="'+name+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>');
  zip.file('xl/_rels/workbook.xml.rels', relationships(sheets.map((_,i)=>relation(i+1,'worksheet','worksheets/sheet'+(i+1)+'.xml')).join('')+
    relation(sheets.length+1,'styles','styles.xml')));
  zip.file('xl/styles.xml',workbookStyles());
  sheets.forEach((sheet,i)=>zip.file('xl/worksheets/sheet'+(i+1)+'.xml',worksheet(sheet)));
  return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:mediaTypes.xlsx});
}

const palette = {blue:'1648D6', night:'16283C', light:'E8EEFF', ink:'102035', white:'FFFFFF', muted:'526478', orange:'FF821E', gray:'DFE6EF'};
function trendRows(report) {
  const sorted = [...report.days].filter(d=>isoDay(d.day)).sort((a,b)=>a.day.localeCompare(b.day));
  if (!sorted.length) return [];
  const start = isoDay(report.from) || sorted[0].day;
  const end = isoDay(report.to) || sorted.at(-1).day;
  const map = new Map(sorted.map(d=>[d.day,d]));
  const endTime = Date.parse(end+'T12:00:00Z'), startTime = Date.parse(start+'T12:00:00Z');
  const rows = [];
  for(let t=Math.max(startTime,endTime-13*86400000); t<=endTime; t+=86400000) {
    const key = new Date(t).toISOString().slice(0,10);
    rows.push(map.get(key) || {day:key});
  }
  return rows;
}
function duration(seconds) {
  const s=safeNumber(seconds), hours=Math.floor(s/3600),minutes=Math.floor(s%3600/60);
  return hours ? integer.format(hours)+' ч '+minutes+' мин' : minutes ? minutes+' мин '+s%60+' с' : s+' с';
}
async function presentationReport(report) {
  const {default: Presentation} = await import('./report-slides.mjs');
  const deck = new Presentation();
  deck.layout='LAYOUT_WIDE'; deck.author='Мегаполис Медиа'; deck.company='Мегаполис Медиа';
  deck.subject='Статистика сайта и эфира'; deck.title='Вместе Радио · '+period(report);
  deck.theme={headFontFace:'Aptos Display',bodyFontFace:'Aptos',lang:'ru-RU'};
  const addText=(slide,content,x,y,w,h,options={})=>slide.addText(String(content),{
    x,y,w,h,margin:0,breakLine:false,fontFace:'Aptos',fontSize:16,color:palette.ink,align:'left',
    valign:'mid',fit:'shrink',...options
  });
  const rect=(s,x,y,w,h,color)=>s.addShape(deck.ShapeType.rect,{x,y,w,h,line:{color,transparency:100},fill:{color}});
  const base=(title,dark=false)=>{
    const s=deck.addSlide();
    s.background={color:dark?palette.night:palette.white};
    const textColor=dark?palette.white:palette.ink, second=dark?'CCD7E8':palette.muted;
    addText(s,'ВМЕСТЕ РАДИО',.66,.36,4,.3,{bold:true,charSpacing:1.8,color:dark?palette.orange:palette.blue,fontSize:14});
    addText(s,period(report),7.12,.36,5.55,.3,{align:'right',color:second,fontSize:15});
    addText(s,title,.64,.95,12.03,.82,{fontFace:'Aptos Display',bold:true,fontSize:39,color:textColor});
    rect(s,.67,6.87,12,.013,dark?'47566B':palette.gray);
    addText(s,'Мегаполис Медиа',.67,6.98,5,.25,{color:second,fontSize:12});
    return s;
  };
  const tile=(s,x,y,w,label,value,background=palette.light,ink=palette.ink)=>{
    rect(s,x,y,w,1.55,background);
    addText(s,value,x+.20,y+.13,w-.40,.78,{fontSize:37,bold:true,color:ink,fontFace:'Aptos Display'});
    addText(s,label,x+.20,y+.96,w-.40,.43,{fontSize:16,color:ink});
  };
  const t=report.totals,num=key=>integer.format(safeNumber(t[key]));
  const overview=base('Аудитория проекта',true);
  tile(overview,.67,2.25,3.86,'Уникальные посетители',num('visitors'),palette.blue,palette.white);
  tile(overview,4.73,2.25,3.86,'Уникальные слушатели',num('listeners'),palette.light);
  tile(overview,8.79,2.25,3.88,'Уникальные игроки',num('players'),palette.orange);
  const supporting=[['visits','посещений'],['rounds','начатых раундов'],['messages','сообщений в чате']];
  supporting.forEach(([key,label],i)=>{
    const x=.68+i*4.06;
    addText(overview,num(key),x,4.46,3.8,.72,{bold:true,color:palette.white,fontSize:31});
    addText(overview,label,x,5.28,3.8,.38,{color:'DCE5F2',fontSize:17});
  });
  const trend=base('Аудитория по дням');
  const days=trendRows(report);
  if(days.length){
    const series=[['visitors','Посетители'],['listeners','Слушатели'],['players','Игроки']].map(([key,name])=>({
      name,labels:days.map(d=>localDate(d.day).slice(0,5)),values:days.map(d=>safeNumber(d[key]))}));
    addText(trend,localDate(days[0].day)+' – '+localDate(days.at(-1).day)+' · Москва',.67,1.94,12,.38,{color:palette.muted});
    trend.addChart(deck.ChartType.bar,series,{x:.6,y:2.5,w:12.12,h:4.1,barDir:'col',barGrouping:'clustered',
      showLegend:true,legendPos:'b',legendFontSize:12,legendColor:palette.ink,
      chartColors:[palette.blue,palette.orange,'20988B'],catAxisLabelFontFace:'Aptos',catAxisLabelFontSize:11,
      catAxisLabelColor:palette.muted,valAxisLabelColor:palette.muted,valAxisLabelFontSize:11,
      valAxisMinVal:0,valAxisLabelFormatCode:'#,##0',valGridLine:{color:palette.gray,size:.6},showTitle:false,
      showBorder:false,showValue:false,showCatName:false,showMarker:false});
  } else addText(trend,'За выбранный период событий пока нет.',.67,2.5,11.9,2.15,{fontSize:26,color:palette.muted});
  const radio=base('Прослушивание радио');
  tile(radio,.67,2.10,5.9,'Уникальные слушатели',num('listeners'),palette.blue,palette.white);
  tile(radio,6.78,2.10,5.89,'Запуски воспроизведения',num('plays'));
  tile(radio,.67,3.88,5.9,'Слушатели прямого эфира',num('liveListeners'));
  tile(radio,6.78,3.88,5.89,'Слушатели демозаписи',num('demoListeners'));
  addText(radio,'Суммарное время прослушивания',.67,5.92,7,.5,{color:palette.muted,fontSize:18});
  addText(radio,duration(t.listenSeconds),7.95,5.84,4.7,.62,{align:'right',bold:true,fontSize:25});
  const games=base('Игры и участие');
  const header = ['Игра','Уникальные игроки','Начатые раунды','Завершённые раунды','Победы'];
  const headerCells=header.map(text=>({text,options:{bold:true,color:palette.white,fill:palette.night}}));
  const byKey = new Map(report.games.map(g=>[g.game,g]));
  const gameRows = ['descent','hunt','grill','quiz'].filter(key=>key==='quiz'||byKey.get(key)?.rounds>0).map(key=>[gameName(key),...gameMetrics.map(([metric])=>integer.format(safeNumber(byKey.get(key)?.[metric])))]);
  games.addTable([headerCells,...gameRows],{x:.67,y:2.08,w:12,autoPage:false,margin:.13,rowH:.74,colW:[3.04,2.28,2.32,2.54,1.82],
    fontFace:'Aptos',fontSize:17,color:palette.ink,border:{type:'solid',color:palette.white,pt:1},fill:palette.light,valign:'middle'});
  tile(games,.67,4.9,5.9,'Все начатые раунды',num('rounds'),palette.blue,palette.white);
  tile(games,6.78,4.9,5.89,'Все завершённые раунды',num('finished'));
  for(const table of portalTables(report)){const rows=table.rows.length?table.rows:[['Пока нет данных',...table.headers.slice(1).map(()=> '—')]];for(let start=0;start<rows.length;start+=7){const slide=base(table.title+(start?' · продолжение':''));slide.addTable([table.headers.map(text=>({text,options:{bold:true,color:palette.white,fill:palette.night}})),...rows.slice(start,start+7)],{x:.67,y:2.08,w:12,autoPage:false,margin:.1,rowH:.48,colW:table.headers.map(()=>12/table.headers.length),fontFace:'Aptos',fontSize:14,color:palette.ink,border:{type:'solid',color:palette.white,pt:1},fill:palette.light,valign:'middle'});addText(slide,'Игроки — анонимные браузеры. Новые показатели собираются с обновления портала.',.67,6.35,12,.3,{fontSize:12,color:palette.muted})}}
  const data = await deck.write({outputType:'uint8array',compression:true});
  return new Blob([data],{type:mediaTypes.pptx});
}

const mediaTypes = {xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'};
export async function reportFile(format, report) {
  const normalized = {...report, totals:report.totals || {}, days:report.days || [], games:report.games || []};
  const builders={csv:csvReport,xlsx:workbookReport,pptx:presentationReport};
  if(!Object.hasOwn(builders,format)) throw new Error('Неизвестный формат отчёта');
  return builders[format](normalized);
}
export async function exportReport(format, report) {
  const file=await reportFile(format,report);
  const link=document.createElement('a'), url=URL.createObjectURL(file);
  link.href=url;
  link.download='Вместе-Радио_'+(isoDay(report.from)||'начало')+'_'+(isoDay(report.to)||'последние-данные')+'.'+format;
  document.body.append(link);
  try { link.click(); } finally { link.remove(); setTimeout(()=>URL.revokeObjectURL(url),60000); }
}
