(function(){
var app=document.getElementById('app'),done=false,booted=false;
function fallback(why){if(done||booted)return;done=true;try{console.error('CF load failed',why)}catch(e){}try{window.__cfRoot&&window.__cfRoot.unmount()}catch(e){}var t=document.getElementById('cf-fallback');if(t)app.innerHTML=t.innerHTML}
function onErr(e){fallback(e&&(e.error||e.message))}
window.addEventListener('error',onErr);
function load(src,integrity){return new Promise(function(ok,no){var s=document.createElement('script');s.src=src;s.crossOrigin='anonymous';if(integrity)s.integrity=integrity;s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
var ready=new Promise(function(ok){if(document.readyState!=='loading')ok();else document.addEventListener('DOMContentLoaded',ok)});
var react=ready.then(function(){var u='https://unpkg.com/';return(window.React?0:load(u+'react@18.3.1/umd/react.production.min.js','sha384-DGyLxAyjq0f9SPpVevD6IgztCFlnMF6oW/XQGmfe+IsZ8TqEiDrcHkMLKI6fiB/Z'))}).then(function(){return window.ReactDOM?0:load('https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js','sha384-gTGxhz21lVGYNMcdJOyq01Edg0jhn/c22nsx0kyqP0TxaV5WVdsSH1fSDUf5YJj1')}).then(function(){if(!window.React||!window.ReactDOM)throw new Error('react unavailable')});
// slow connection: after 6 s the shell shows the confirmed essentials so the visitor is never left with only a spinner
var slow=setTimeout(function(){var sh=document.getElementById('cf-shell'),t=document.getElementById('cf-fallback');if(!sh||!t||done)return;var d=document.createElement('div');d.innerHTML=t.innerHTML;var dl=d.querySelector('dl'),ps=d.querySelectorAll('p');var box=document.getElementById('cf-slow');box.innerHTML='<p>This connection is slow. While the full site loads, here are the essentials.</p>';if(dl)box.appendChild(dl);if(ps[1])box.appendChild(ps[1]);sh.className+=' is-slow'},6000);
var stall=setTimeout(function(){fallback('timeout')},45000);
react.then(function(){return load('/app/app.js')}).then(function(){var n=0;(function check(){if(done)return;if(!document.getElementById('cf-shell')&&app.firstChild){booted=true;clearTimeout(stall);clearTimeout(slow);window.removeEventListener('error',onErr);return}if(++n>300)return fallback('mount');setTimeout(check,50)})()}).catch(fallback);
})();
