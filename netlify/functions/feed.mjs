// Берёт последние посты открытого канала и отдаёт их магазину
const CHANNEL = "sneakersminskstore";
const BRANDS = ["New Balance","Native","Timberland","Nike","Adidas","Asics","Jordan","Puma","Reebok","Vans","Fila","Lacoste","Columbia","Merrell","The North Face","Moncler"];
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
    const brand=BRANDS.find(b=>text.toLowerCase().includes(b.toLowerCase()));
    const first=text.split("\n")[0].trim();
    const name=/руб|размер|доставк/i.test(first) ? (brand||"Новинка") : first.slice(0,60);
    return {id:(m.match(/data-post="[^"\/]+\/(\d+)"/)||[])[1], img, t:text.slice(0,200), n:name, b:brand, p:+price, s:sizes, c:/куртк|худи|футболк|штаны|анорак|свитшот/i.test(text)?"Одежда":"Кроссовки"};
  }).filter(Boolean).reverse();
}
// одна страница канала (около 20 сообщений); next нужен для более старых
export default async (req) => {
  const before = (new URL(req.url).searchParams.get("before")||"").replace(/\D/g,"");
  const r = await fetch("https://t.me/s/"+CHANNEL+(before?"?before="+before:""));
  if(!r.ok) return Response.json({items:[],next:null},{status:502});
  const html = await r.text();
  const ids = [...html.matchAll(/data-post="[^"\/]+\/(\d+)"/g)].map(m=>+m[1]);
  const min = ids.length ? Math.min(...ids) : 0;
  const next = min>1 && (!before || min < +before) ? min : null;
  return Response.json({items:parse(html), next}, {headers:{
    "Cache-Control":"public, max-age=60",
    "Netlify-CDN-Cache-Control":"public, max-age="+(before?3600:300),
    "Netlify-Vary":"query"
  }});
};
export const config = { path: "/api/feed" };
