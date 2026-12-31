// Берёт последние посты открытого канала и отдаёт их магазину
// мужской (основной) и женский каналы
export const CHANNELS = {m:"sneakersminskstore", w:"sneaker_shot_by_girl", c:"sneakershot_clothes", s:"sneakers_sale_by"};
const BRANDS = ["New Balance","Native","Timberland","Nike","Adidas","Asics","Jordan","Puma","Reebok","Vans","Fila","Lacoste","Columbia","Merrell","The North Face","Moncler","Umbro","Supreme"];
// другие написания и модели, по которым узнаём бренд
const ALIASES = {"New Balance":["new balance","нью ?баланс","\\bnb\\b"],"Nike":["nike","найк","air ?force","air ?max","dunk"],"Adidas":["adidas","адидас","terrex","samba","campus","gazelle"],"Jordan":["jordan","джордан"],"Timberland":["timberland","тимберленд"],"Asics":["asics","асикс"]};
const RULES = BRANDS.map(b=>[b,new RegExp((ALIASES[b]||[b]).join("|"),"i")]);
const found = s => RULES.filter(([,re])=>re.test(s)).map(([b])=>b);
// сначала первая строка с названием; иначе весь текст, но только если бренд там один
export function brandOf(text){
  const title = found(text.split("\n")[0]);
  if(title.length===1) return title[0];
  if(title.includes("Jordan")) return "Jordan";
  const all = found(text.replace(/https?:\/\/\S+|@\S+|#\S+/g," "));
  return !title.length && all.length===1 ? all[0] : undefined;
}
const decode = s => s.replace(/<br\s*\/?>/g,"\n").replace(/<[^>]+>/g,"").replace(/&quot;/g,'"').replace(/&#0?39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&");
export function parse(html){
  return html.split("tgme_widget_message_wrap").slice(1).map(m=>{
    const img=(m.match(/tgme_widget_message_photo_wrap[^>]*?background-image:url\('([^']+)'\)/)||[])[1];
    const text=decode((m.match(/js-message_text[^>]*>([\s\S]*?)<\/div>/)||[])[1]||"").trim();
    const price=(text.match(/(\d+)\s*(?:руб|р\.|byn)/i)||[])[1];
    if(!img||!price||/продан/i.test(text)) return null;
    const range=text.match(/размер\S*\s*:?\s*(\d{2})\s*[-–—]\s*(\d{2})/i);
    const one=text.match(/размер\S*\s*:?\s*((?:\d{2}[\s,]*)+)/i) || text.match(/(\d{2})\s*размер/i);
    const sizes=range ? Array.from({length:Math.max(0,range[2]-range[1]+1)},(_,i)=>+range[1]+i)
      : one ? [...new Set(one[1].match(/\d{2}/g).map(Number))] : [];
    const brand=brandOf(text);
    const first=text.split("\n")[0].trim();
    const name=/руб|размер|доставк/i.test(first) ? (brand||"Новинка") : first.slice(0,60);
    const d=Date.parse((m.match(/<time datetime="([^"]+)"/)||[])[1])||0;
    const imgs=[...m.matchAll(/tgme_widget_message_photo_wrap[^>]*?background-image:url\('([^']+)'\)/g)].map(p=>p[1]);
    return {imgs, d, id:(m.match(/data-post="[^"\/]+\/(\d+)"/)||[])[1], img, t:text.slice(0,200), n:name, b:brand, p:+price, s:sizes, c:/куртк|худи|футболк|штаны|анорак|свитшот/i.test(text)?"Одежда":"Кроссовки"};
  }).filter(Boolean).reverse();
}
// одна страница канала (около 20 сообщений); next нужен для более старых
export default async (req) => {
  const params = new URL(req.url).searchParams;
  const g = ["w","c","s"].includes(params.get("c")) ? params.get("c") : "m";
  const before = (params.get("before")||"").replace(/\D/g,"");
  const r = await fetch("https://t.me/s/"+CHANNELS[g]+(before?"?before="+before:""));
  if(!r.ok) return Response.json({items:[],next:null},{status:502});
  const html = await r.text();
  const ids = [...html.matchAll(/data-post="[^"\/]+\/(\d+)"/g)].map(m=>+m[1]);
  const min = ids.length ? Math.min(...ids) : 0;
  const next = min>1 && (!before || min < +before) ? min : null;
  const items = parse(html).map(x=>{
    const item = {...x, g, id:(g==="m"?"":g)+x.id};
    if(g==="c"){
      // одежда: буквенные размеры, пол только если он назван в посте
      const after = (x.t.split(/размер\S*/i)[1]||"").split("\n")[0].toUpperCase();
      const letters = after.match(/(?<![A-ZА-Я])(XXXL|XXL|XL|XS|S|M|L)(?![A-ZА-Я])/g);
      if(letters) item.s = [...new Set(letters)];
      item.c = "Одежда";
      item.g = /женск/i.test(x.t) ? "w" : /мужск/i.test(x.t) ? "m" : "";
    }
    return item;
  });
  return Response.json({items, next}, {headers:{
    "Cache-Control":"public, max-age=60",
    "Netlify-CDN-Cache-Control":"public, durable, max-age="+(before?300:120)+", stale-while-revalidate=600",
    "Netlify-Vary":"query"
  }});
};
export const config = { path: "/api/feed" };
