:root{--bg:#11100F;--ivory:#F2EDE4;--plum:#49235F;--mauve:#9A788E;--champagne:#C8B99F;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ivory);font:300 16px/1.6 Jost,sans-serif}
h1,h2,h3,.logo,em{font-family:'Cormorant Garamond',serif;font-weight:500;line-height:1.1}
h1{font-size:clamp(3rem,9vw,6rem);margin:0}h2{font-size:2.4rem}h3{font-size:1.5rem;margin:.6rem 0}
a{color:var(--champagne)}
header,main,footer{max-width:1100px;margin:auto;padding:1rem}
header{display:flex;flex-wrap:wrap;gap:1rem;justify-content:space-between;align-items:center;border-bottom:1px solid var(--mauve)}
.logo{font-size:2rem;text-decoration:none;color:var(--ivory)}
nav{display:flex;gap:1.25rem;flex-wrap:wrap;align-items:center}nav a{text-decoration:none}
.hero{background:var(--plum);padding:clamp(2rem,7vw,5rem)}
.filters,.row{display:flex;gap:1rem;flex-wrap:wrap}.filters{margin:2rem 0}
.row{justify-content:space-between;align-items:center;padding:.8rem 0;border-bottom:1px solid #9A788E55}.row>span:first-child{flex:1;min-width:180px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:2rem}
.pic{aspect-ratio:3/4;background:var(--plum)}.pic img{width:100%;height:100%;object-fit:cover}
.price{color:var(--champagne)}
input,select,textarea,button{font:inherit;padding:.7rem 1rem;background:var(--bg);color:var(--ivory);border:1px solid var(--mauve)}
button{background:var(--plum);cursor:pointer}button:hover{border-color:var(--ivory)}button:disabled{opacity:.5;cursor:default}
.ghost{background:none}.link{background:none;border:0;padding:0;color:var(--champagne)}
:focus-visible{outline:2px solid var(--champagne);outline-offset:2px}
.narrow{max-width:640px;margin:2rem auto}form.narrow,.narrow form{display:flex;flex-direction:column;gap:.8rem}
.msg{background:var(--champagne);color:var(--bg);padding:.6rem 1rem}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:1rem}.stats p{border:1px solid var(--mauve);padding:1rem}.stats b{display:block;font:2rem 'Cormorant Garamond',serif}
footer{color:var(--mauve);text-align:center;font-style:italic}

html{scroll-behavior:smooth}
body{background:radial-gradient(900px 600px at 85% 0,#49235f55,transparent),var(--bg) fixed}
header{position:sticky;top:0;z-index:5;background:#11100fe6;backdrop-filter:blur(10px)}
button,input,select,textarea{border-radius:999px;transition:.25s}textarea{border-radius:18px}
.hero{display:grid;grid-template-columns:1.2fr 1fr;gap:2rem;align-items:end;margin-top:1.5rem;padding-bottom:0;border-radius:28px;overflow:hidden;background:linear-gradient(120deg,#1d1020,var(--plum) 60%,#6b3a62)}
.hero>div:first-child{align-self:center;padding-bottom:clamp(2rem,6vw,4rem)}.hero em{color:#d9b8cf}
.hero button{background:var(--ivory);color:var(--bg);padding:.8rem 1.8rem}.hero button:hover{transform:translateY(-3px)}
.arches{display:flex;gap:12px;align-items:flex-end;height:320px}
.arches i{flex:1;height:75%;border-radius:999px 999px 0 0;background:linear-gradient(#c8b99f,#9a788e 45%,#2a1530);animation:rise 1s ease-out both}
.arches i:nth-child(2){height:100%;animation-delay:.15s}.arches i:nth-child(3){height:60%;animation-delay:.3s}
@keyframes rise{from{transform:translateY(100%)}}
.promise{display:flex;flex-wrap:wrap;gap:1rem;list-style:none;padding:1.5rem 0;margin:0;color:var(--mauve);border-bottom:1px solid #9a788e55}
.promise li{flex:1;min-width:180px}.promise b{display:block;color:var(--ivory);font:500 1.4rem 'Cormorant Garamond',serif}
article{display:flex;flex-direction:column}article p{margin:.2rem 0}article button{margin-top:auto}
.pic{position:relative;overflow:hidden;border-radius:999px 999px 18px 18px;background:linear-gradient(160deg,var(--mauve),var(--plum) 55%,#1d1020)}
.pic span{position:absolute;inset:0;display:grid;place-items:center;font:italic 6rem 'Cormorant Garamond',serif;opacity:.4}
.pic img{position:relative;transition:transform .6s}article:hover img{transform:scale(1.07)}
.preview{width:140px;border-radius:12px}
@media(max-width:700px){.hero{grid-template-columns:1fr}.arches{height:160px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
