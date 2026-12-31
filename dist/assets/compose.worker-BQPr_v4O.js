(function(){let e=1920,t=1080,n={small:230,medium:330,large:460},r={"16:9":16/9,"4:3":4/3,"1:1":1,"9:16":9/16},i={gold:{name:`Gold`,colors:[`#b8892b`,`#fffff0`,`#f7e7ce`,`#d4af37`]},silver:{name:`Silver`,colors:[`#8e9aa6`,`#ffffff`,`#cfd8dc`,`#a9b4be`]},rose:{name:`Rose`,colors:[`#b76e79`,`#fff1ee`,`#f4c2c2`,`#d98c95`]},ocean:{name:`Ocean`,colors:[`#1769aa`,`#e0f7ff`,`#5cc8f2`,`#2a8fd0`]},emerald:{name:`Emerald`,colors:[`#0f8a5f`,`#eafff5`,`#6fe0b0`,`#1fb57c`]}},a=(e,t)=>Math.min(t,Math.max(0,e));function o({corner:i,x:o,y:s,size:c,ratio:l}){let u=Math.sqrt(r[l]),d=Math.round(n[c]*u),f=Math.round(n[c]/u);return o===null?{x:i.endsWith(`left`)?32:e-d-32,y:i.startsWith(`top`)?32:t-f-32,w:d,h:f}:{x:Math.round(a(o,e-d)),y:Math.round(a(s,t-f)),w:d,h:f}}function s(e,{x:t,y:n,w:r,h:i},{shape:a,radius:o},s){let[c,l]=[r-s*2,i-s*2],u=Math.max(0,Math.min(r,i)*o/100-s);e.beginPath(),e.roundRect(t+s,n+s,c,l,a===`circle`?{x:c/2,y:l/2}:u)}let c=e=>e.isStill?0:performance.now()%8e3/8e3*Math.PI*2;function l(e,t,n){let r=e.createConicGradient(c(n),t.x+t.w/2,t.y+t.h/2),{colors:a}=i[n.palette];[...a,a[0]].forEach((e,t)=>r.addColorStop(t/a.length,e)),s(e,t,n,1),e.lineWidth=2,e.strokeStyle=r,e.stroke()}function u(n,r,i,a){let c=n.canvas.width/e;if(n.setTransform(c,0,0,c,0,0),n.fillStyle=`#000`,n.fillRect(0,0,e,t),r){let i=Math.min(e/r.width,t/r.height),[a,o]=[Math.round(r.width*i),Math.round(r.height*i)];n.imageSmoothingQuality=i>1?`high`:`medium`,n.drawImage(r.source,Math.round((e-a)/2),Math.round((t-o)/2),a,o)}if(!i)return;let u=o(a),d=Math.min(i.width/u.w,i.height/u.h),[f,p]=[u.w*d,u.h*d];n.imageSmoothingQuality=`high`,n.save(),s(n,u,a,+!!a.hasBorder),n.clip(),n.drawImage(i.source,(i.width-f)/2,(i.height-p)/2,f,p,u.x,u.y,u.w,u.h),n.restore(),a.hasBorder&&l(n,u,a)}let d=`#version 300 es
uniform vec4 rect; // x, y, w, h in 1920x1080
out vec2 at;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 p = (rect.xy + at * rect.zw) / vec2(${e}.0, ${t}.0);
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}`,f=e=>[1,3,5].map(t=>parseInt(e.slice(t,t+2),16)/255);function p(n){let r=new OffscreenCanvas(Math.round(n*e/t),n),a=r.getContext(`webgl2`,{alpha:!1,antialias:!1});if(!a)return null;let s=a.createProgram();for(let[e,t]of[[a.VERTEX_SHADER,d],[a.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec2 at;
uniform sampler2D image;
uniform bool isCamera;
uniform vec4 rect;
uniform vec2 crop;     // the part of the camera picture that is shown
uniform float corner;  // radius in pixels, or -1 for a circle
uniform float ring;    // width of the border, 0 for none
uniform float angle;
uniform float soft;    // one pixel of the video
uniform vec3 colors[4];
out vec4 color;

/** Distance to the edge of the shape: below 0 inside. */
float edge(vec2 p, vec2 half_) {
  if (corner < 0.0) {
    vec2 q = p / half_;
    float f = length(q);
    return f < 0.01 ? -min(half_.x, half_.y) : (f - 1.0) * f / length(q / half_);
  }
  vec2 q = abs(p) - half_ + corner;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
}

void main() {
  if (!isCamera) {
    color = vec4(texture(image, at).rgb, 1.0);
    return;
  }
  vec2 p = (at - 0.5) * rect.zw;
  float d = edge(p, rect.zw / 2.0);
  vec3 picture = texture(image, (at - 0.5) * crop + 0.5, -0.5).rgb;
  float turn = fract((atan(p.y, p.x) - angle) / 6.2831853) * 4.0;
  int i = int(turn) % 4;
  vec3 light = mix(colors[i], colors[(i + 1) % 4], fract(turn));
  float onRing = ring > 0.0 ? clamp(0.5 + (d + ring) / soft, 0.0, 1.0) : 0.0;
  color = vec4(mix(picture, light, onRing), clamp(0.5 - d / soft, 0.0, 1.0));
}`]]){let n=a.createShader(e);a.shaderSource(n,t),a.compileShader(n),a.attachShader(s,n)}if(a.linkProgram(s),!a.getProgramParameter(s,a.LINK_STATUS))return console.warn(`Class recording draws without WebGL:`,a.getProgramInfoLog(s)),null;a.useProgram(s);let l=e=>a.getUniformLocation(s,e),u=Object.fromEntries([`rect`,`isCamera`,`crop`,`corner`,`ring`,`angle`,`soft`,`colors`].map(e=>[e,l(e)]));a.enable(a.BLEND),a.blendFunc(a.SRC_ALPHA,a.ONE_MINUS_SRC_ALPHA),a.uniform1f(u.soft,t/n),a.clearColor(0,0,0,1);function p(e){let t=a.createTexture(),n=null;return a.bindTexture(a.TEXTURE_2D,t),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_S,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_T,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,e?a.LINEAR_MIPMAP_LINEAR:a.LINEAR),r=>{a.bindTexture(a.TEXTURE_2D,t),r!==n&&(n=r,a.texImage2D(a.TEXTURE_2D,0,a.RGBA,a.RGBA,a.UNSIGNED_BYTE,r),e&&a.generateMipmap(a.TEXTURE_2D))}}let m=p(!1),h=p(!0);return{canvas:r,isLost:()=>a.isContextLost(),draw(n,s,l){if(a.viewport(0,0,r.width,r.height),a.clear(a.COLOR_BUFFER_BIT),n){let r=Math.min(e/n.displayWidth,t/n.displayHeight),[i,o]=[Math.round(n.displayWidth*r),Math.round(n.displayHeight*r)];m(n),a.uniform1i(u.isCamera,0),a.uniform4f(u.rect,Math.round((e-i)/2),Math.round((t-o)/2),i,o),a.drawArrays(a.TRIANGLE_STRIP,0,4)}if(!s)return;let{x:d,y:p,w:g,h:_}=o(l),v=Math.min(s.displayWidth/g,s.displayHeight/_);h(s),a.uniform1i(u.isCamera,1),a.uniform4f(u.rect,d,p,g,_),a.uniform2f(u.crop,g*v/s.displayWidth,_*v/s.displayHeight),a.uniform1f(u.corner,l.shape===`circle`?-1:Math.min(g,_)*l.radius/100),a.uniform1f(u.ring,l.hasBorder?2:0),a.uniform1f(u.angle,c(l)),a.uniform3fv(u.colors,i[l.palette].colors.flatMap(f)),a.drawArrays(a.TRIANGLE_STRIP,0,4)}}}let m={screen:null,camera:null},h=null,g=30,_=0,v=0,y=b(t);function b(e){return p(e)||x(e)}function x(n){let r=new OffscreenCanvas(Math.round(n*e/t),n),i=r.getContext(`2d`,{alpha:!1}),a=e=>e&&{source:e,width:e.displayWidth,height:e.displayHeight};return{canvas:r,isLost:()=>!1,draw:(e,t,n)=>u(i,a(e),a(t),n)}}self.onmessage=({data:e})=>{e.look&&(h=e.look),e.fps&&(g=e.fps),e.height&&e.height!==y.canvas.height&&(y=b(e.height)),e.done&&_--,e.kind&&(m[e.kind]?.close(),m[e.kind]=e.frame)};let S=performance.now();function C(){if(h&&m.screen&&_<12){y.isLost()&&(y=x(y.canvas.height)),y.draw(m.screen,m.camera,h);let e=new VideoFrame(y.canvas,{timestamp:Math.round(performance.now()*1e3)});_++,v++,self.postMessage(e,[e])}S=Math.max(S+1e3/g,performance.now()+1),setTimeout(C,S-performance.now())}C(),setInterval(()=>{self.postMessage({drawn:v}),v=0},1e3)})();