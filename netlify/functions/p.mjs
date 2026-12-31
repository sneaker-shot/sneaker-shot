// ссылка на пару с её фото и ценой в превью: /p/ID
import { parse, CHANNELS } from "./feed.mjs";
const esc = s => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
export default async (req, context) => {
  const id = String(context.params.id || "").replace(/[^a-z0-9]/gi,"");
  const m = id.match(/^([wcs]?)(\d+)$/);
  let title="SNEAKER SHOT", text="Каталог с подбором по размеру", img=new URL("/preview.jpg",req.url).href;
  if(m) try{
    const r = await fetch("https://t.me/s/"+CHANNELS[m[1]||"m"]+"?before="+(+m[2]+1));
    const x = parse(await r.text()).find(i=>i.id===m[2]);
    if(x){ title=x.n+" — "+x.p+" руб."; text=x.s.length?"Размеры: "+x.s.join(", "):text; img=x.img; }
  }catch(e){}
  const to="/shop.html?p="+id;
  return new Response(`<!DOCTYPE html><meta charset="utf-8"><title>${esc(title)}</title><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(text)}"><meta property="og:image" content="${esc(img)}"><meta name="twitter:card" content="summary_large_image"><meta http-equiv="refresh" content="0;url=${to}"><a href="${to}">Открыть</a>`,
    {headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=300"}});
};
export const config = { path: "/p/:id" };
