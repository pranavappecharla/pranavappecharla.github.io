(function () {
  'use strict';

  var doc = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var motionQ = matchMedia('(prefers-reduced-motion: reduce)');
  var apple = /Mac|iPod|iPhone|iPad/.test(navigator.platform || '');
  var MAIL = $('mail').textContent.trim();

  /* --------------------------------------------------------- Toast + clipboard */
  var toastTimer;
  function toast(msg) {
    $('toast').textContent = msg;
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $('toast').classList.remove('show'); }, 2400);
  }
  function copyText(str) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(str).catch(function () { return copyOld(str); });
    return copyOld(str);
  }
  /* In-app browsers often refuse the clipboard API but still allow this older route. */
  function copyOld(str) {
    var t = document.createElement('textarea'), back = document.activeElement;
    t.value = str;
    t.setAttribute('readonly', '');
    t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(t);
    t.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    t.remove();
    if (back && back.focus) back.focus({ preventScroll: true });
    return ok ? Promise.resolve() : Promise.reject(new Error('clipboard unavailable'));
  }

  /* ---------------------------------------------------------
     MOTION HELPERS
     Every one of these lands on the same end state with motion switched
     off, so nothing on the page depends on an animation having run.
     --------------------------------------------------------- */
  var OUT = 'cubic-bezier(.2,.8,.2,1)', POP = 'cubic-bezier(.34,1.45,.5,1)';
  function still() { return motionQ.matches || !Element.prototype.animate; }

  /* Old words lift away, new ones rise in, and the button resizes around them. */
  function swapText(node, text) {
    if (node.dataset.now === text) return;
    node.dataset.now = text;
    if (still()) { node.textContent = text; return; }
    var box = node.closest('.btn'), from = box && box.offsetWidth;
    node.style.display = 'inline-block';
    node.animate([{ opacity: 1, transform: 'none', filter: 'none' }, { opacity: 0, transform: 'translateY(-8px)', filter: 'blur(3px)' }],
      { duration: 130, easing: 'ease-in', fill: 'forwards' }).onfinish = function () {
      if (node.dataset.now !== text) return;
      this.cancel();
      node.textContent = text;
      node.animate([{ opacity: 0, transform: 'translateY(9px)', filter: 'blur(3px)' }, { opacity: 1, transform: 'none', filter: 'none' }],
        { duration: 260, easing: OUT });
      if (box && box.offsetWidth !== from) box.animate([{ width: from + 'px' }, { width: box.offsetWidth + 'px' }], { duration: 300, easing: OUT });
    };
  }

  /* A value arrives one character at a time, then turns back into plain text. */
  function popIn(node, text) {
    if (still()) { node.textContent = text; return; }
    node.textContent = '';
    var wrap = document.createElement('span');
    wrap.className = 'digits';
    text.split('').forEach(function (c, i) {
      var s = document.createElement('span');
      s.style.setProperty('--i', i);
      s.textContent = c;
      wrap.appendChild(s);
    });
    node.appendChild(wrap);
    setTimeout(function () { if (wrap.parentNode === node) node.textContent = text; }, 600 + text.length * 45);
  }

  function shake(node) {
    if (still()) return;
    node.animate([0, -7, 6, -5, 3, -1, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)' }; }), { duration: 340, easing: 'ease-out' });
  }

  function confetti(from) {
    if (still()) return;
    var box = from.getBoundingClientRect(), layer = document.createElement('div');
    var colors = ['#0FA595', '#FF8A5C', '#4B8DF0', '#F2B632', '#E25877'];
    layer.className = 'bits';
    document.body.appendChild(layer);
    for (var i = 0; i < 56; i++) {
      var b = document.createElement('i'), side = i % 2 ? 1 : -1;
      var out = side * (40 + Math.random() * 300), up = 130 + Math.random() * 230, spin = (Math.random() - .5) * 1100;
      b.style.left = (box.left + box.width / 2) + 'px';
      b.style.top = (box.top + box.height * .55) + 'px';
      b.style.background = colors[i % colors.length];
      if (i % 3 === 0) b.style.height = '5px';
      if (i % 4 === 0) b.style.borderRadius = '50%';
      layer.appendChild(b);
      b.animate([
        { transform: 'translate(0,0) rotate(0) scale(.4)', opacity: 1, easing: 'cubic-bezier(.12,.7,.35,1)' },
        { transform: 'translate(' + out * .72 + 'px,' + -up + 'px) rotate(' + spin * .5 + 'deg)', opacity: 1, offset: .36, easing: 'cubic-bezier(.5,.05,.85,.6)' },
        { transform: 'translate(' + out + 'px,' + (170 + Math.random() * 170) + 'px) rotate(' + spin + 'deg)', opacity: 0 }
      ], { duration: 1300 + Math.random() * 600, delay: Math.random() * 70, fill: 'both' });
    }
    setTimeout(function () { layer.remove(); }, 2200);
  }

  /* ---------------------------------------------------------
     SPINE
     A glass backbone that runs the length of the page. Scrolling travels
     down it, dragging twists it, a click sends a jolt along it, and the
     light in its cord and cores answers to Gapcast's forecasts.

     Nothing here needs a library. A frame goes: pose the bones, draw the
     scene from the light for shadows, draw what is solid (the letters, the
     colored cores, the cord, the dust), keep that picture, then draw the
     glass, which bends and splits the picture behind it. The page's z = 0
     lines up with the pixels of the page, so the 3D name sits exactly where
     the heading is, and the heading is still there for search, copying and
     screen readers.

     With reduced motion, or when paused, it's a still. Without WebGL 2 the
     sections keep their colors and the name is ordinary text.
     --------------------------------------------------------- */
  var spine = (function () {
    var OVER = 120, TAU = Math.PI * 2, scn = $('scene'), hold = scn.firstElementChild;
    var stage = $('stage'), cv = $('sky'), main = $('main'), h1 = document.querySelector('h1'), bar = $('bar'), plusBox = $('plus'), calm = $('calm'), grip = $('grip');
    var zones = Array.prototype.slice.call(document.querySelectorAll('.hero,.sec'));
    var slots = Array.prototype.slice.call(document.querySelectorAll('.form'));
    var words = Array.prototype.slice.call(h1.querySelectorAll('.w > span'));
    var tick = Array.prototype.map.call(document.querySelectorAll('#live dd'), function (d) { return d.getAttribute('data-t'); });
    var fills = [], seams = [], W = 0, docH = 0;

    /* ------------------------------------------------ Every zone has a color; the bar and the plus button take the one they sit on */
    function match() {
      [[bar, scrollY + 34], [plusBox, scrollY + innerHeight - 50]].forEach(function (pair) {
        var k = 0;
        seams.forEach(function (y, z) { if (pair[1] > y) k = z + 1; });
        var id = zones[k].getAttribute('data-zone');
        if (pair[0].getAttribute('data-zone') === id) return;
        pair[0].setAttribute('data-zone', id);
        if (pair[0] === bar) tint(k);
      });
    }
    function tint(k) {                                // browser chrome and overscroll match too
      document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.content = fills[k]; });
      doc.style.backgroundColor = fills[k];
    }
    function survey() {
      W = doc.clientWidth;
      docH = stage.clientHeight;
      seams = zones.slice(1).map(function (z) { return z.getBoundingClientRect().top + scrollY; });
      while (seams.length < 6) seams.push(1e6);                                    // the sky shader always takes seven zones
    }
    function colors() {
      fills = zones.map(function (z) { return getComputedStyle(z).getPropertyValue('--bg').trim(); });
      while (fills.length < 7) fills.push(fills[fills.length - 1]);
      tint(zones.findIndex(function (z) { return z.getAttribute('data-zone') === bar.getAttribute('data-zone'); }));
    }

    var gl = null;
    try { gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); } catch (e) {}
    if (!gl) return plain();
    function plain() {
      doc.classList.remove('gl');
      function relay() { survey(); match(); }
      survey(); match(); colors();
      addEventListener('scroll', match, { passive: true });
      addEventListener('resize', relay);
      if ('ResizeObserver' in window) new ResizeObserver(relay).observe(main);
      return { ink: colors, toggle: function () {}, cheer: function () {}, measure: function () {}, call: function () {}, xray: function () {}, made: function () {} };
    }

    /* ------------------------------------------------ Shaders */
    var VIEW = [                                  // page pixels in, with z = 0 landing exactly on the page
      'uniform vec3 uEye;uniform vec4 uWin;',
      'vec4 proj(vec3 p){float w=(uEye.z-p.z)/uEye.z;vec2 s=uEye.xy*w+p.xy-uEye.xy;',
      'float n=200.,f=uEye.z+1600.;',
      'return vec4(2.*(s.x-uWin.x*w)/uWin.z-w,w-2.*(s.y-uWin.y*w)/uWin.w,((f+n)*w*uEye.z-2.*f*n)/(f-n)/uEye.z,w);}'].join('\n');
    var PLACE = [
      'uniform int uPass;uniform vec3 uL;uniform mat4 uSun;uniform float uWall,uFade;out float vFade;',
      // 0 the picture, 1 depth from the light, 2 cast onto the wall
      'vec4 place(vec3 p){vFade=1.;if(uPass==1)return uSun*vec4(p,1.);',
      'if(uPass==2){p-=vec3(uL.xy*.55,uL.z)*(p.z-uWall)/uL.z;vFade=(uFade-p.y)/130.;return proj(p);}return proj(p);}'].join('\n');
    var FINISH = [
      'vec3 finish(vec3 c){vec3 h=max(c-.78,0.);c=min(c,vec3(.78))+.22*(1.-exp(-h/.22));',
      'return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}'].join('\n');
    var LIGHT = [
      'uniform vec3 uEye;uniform vec3 uL;uniform mat4 uSun;uniform highp sampler2DShadow uDepth;uniform float uNight;',
      'float shade(vec3 p,vec3 n){vec3 q=(uSun*vec4(p+n*2.5,1.)).xyz*.5+.5;q.z-=.0016;float t=1.7/2048.,s=0.;',
      'for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=texture(uDepth,q+vec3(vec2(x,y)*t,0.));return s/9.;}',
      // A photo studio: one big softbox above, a tall strip either side, a dim floor. y points down.
      'float studio(vec3 r,float g){float u=-r.y;',
      'float top=smoothstep(.30-g,.62+g,u)*smoothstep(1.02+g,.80-g,u)*smoothstep(.95,.35-g,abs(r.x));',
      'float a=smoothstep(.16+g,.0,abs(r.x+.66-.1*r.y))*smoothstep(-.3,.2,r.z);',
      'float b=smoothstep(.10+g,.0,abs(r.x-.78))*smoothstep(-.3,.2,r.z);',
      'return top*1.1+a*.9+b*.6+.16*smoothstep(-1.,1.,u);}', FINISH].join('\n');
    var TOP = '#version 300 es\nprecision highp float;precision highp int;\n';

    var LETTER_V = TOP + VIEW + PLACE + [
      'layout(location=0) in vec3 a;layout(location=1) in vec3 n;uniform vec4 uAt;uniform mat3 uTurn;uniform vec3 uPivot;',
      'out vec3 vP,vN;out float vZ;',
      'void main(){vec3 p=uTurn*(a-uPivot)+uPivot;p=p*uAt.w+uAt.xyz;vP=p;vN=uTurn*n;vZ=a.z;gl_Position=place(p);}'].join('\n');
    var LETTER_F = TOP + LIGHT + [
      'in float vFade;in vec3 vP,vN;in float vZ;uniform int uPass;uniform vec3 uBody,uSide;uniform float uGloss,uSheen;out vec4 o;',
      'void main(){if(uPass==1)return;if(uPass==2){o=vec4(clamp(vFade,0.,1.));return;}',
      'vec3 V=normalize(uEye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float nv=clamp(dot(N,V),0.,1.);',
      'float nl=dot(N,uL),s=mix(1.,shade(vP,N),.62),face=smoothstep(.80,.98,N.z);',         // glass lets most of the light by
      'vec3 base=mix(uSide,uBody,face);',
      'float deep=mix(.45,1.,smoothstep(-.22,-.01,vZ));',
      'vec3 amb=mix(mix(vec3(.34,.36,.42),vec3(.72,.73,.75),.5-.5*N.y),mix(vec3(.28,.31,.46),vec3(.66,.69,.84),.5-.5*N.y),uNight)*deep;',
      'vec3 c=base*(amb*(.55+.45*s)+max(nl,0.)*s*vec3(.98,.95,.90));',
      'vec3 R=reflect(-V,N);float fr=uGloss+(1.-uGloss)*pow(1.-nv,5.);',
      'c+=studio(R,.05)*fr*(1.-face*.35)*deep*1.5;',
      'float w=(vP.x-uEye.x*1.9+vP.y*.55+uSheen)/uEye.z;float band=smoothstep(-.34,-.08,w)*smoothstep(.30,.02,w)+.45*smoothstep(.40,.46,w)*smoothstep(.62,.54,w);',
      'c+=band*face*uGloss*(.55+.45*s)*vec3(.45,1.,.9)*.36;',
      'o=vec4(finish(c),1.);}'].join('\n');

    var BONE_V = TOP + VIEW + PLACE + [
      'layout(location=0) in vec3 a;layout(location=1) in vec3 n;uniform mat3 uM;uniform vec3 uC;centroid out vec3 vP,vN,vL;',
      'void main(){vec3 p=uM*a+uC;vP=p;vN=uM*n;vL=a;gl_Position=place(p);}'].join('\n');

    // The room the glass stands in. Hard-edged lights give glass its bright streaks, black flags its dark ones.
    var ROOM = [
      'uniform vec3 uZone;uniform vec4 uSpin;',                                              // uSpin: the lights swing round with the pointer
      'float gG=0.;',                                                                         // how fast the reflection is changing across this pixel: softens lights that would otherwise sparkle
      'float strip(float x,float a,float b,float s){s+=gG;return smoothstep(a-s,a+s,x)*smoothstep(b+s,b-s,x)*min(1.,(b-a)/(2.*s)+.35);}',
      'float rate(vec3 d){return clamp(length(fwidth(d))*.75,0.,.6);}',
      'vec3 room(vec3 d){d.xz=vec2(d.x*uSpin.x-d.z*uSpin.y,d.x*uSpin.y+d.z*uSpin.x);d.yz=vec2(d.y*uSpin.z-d.z*uSpin.w,d.y*uSpin.w+d.z*uSpin.z);float u=-d.y;',
      'vec3 c=mix(vec3(.012,.010,.030),vec3(.060,.045,.150),.5+.5*u);',
      'c+=vec3(1.5,1.45,1.6)*strip(u,.58,.90,.03)*strip(d.x,-.62,.50,.05);',                 // softbox overhead
      'c+=vec3(.55,1.05,1.5)*strip(d.x,-.93,-.70,.025)*strip(u,-.62,.66,.08);',             // a cool strip to the left
      'c+=vec3(1.6,.50,.95)*strip(d.x,.64,.80,.02)*strip(u,-.70,.50,.06);',                 // a pink one to the right
      'c+=vec3(1.5,1.4,1.5)*strip(d.x,.86,.90,.008)*strip(u,-.5,.8,.06);',                  // and a hard white line
      'c+=vec3(1.5,.62,.24)*strip(u,-.95,-.66,.05)*strip(d.x,-.45,.70,.10);',               // warm light off the floor
      'c+=vec3(.42,.20,1.1)*strip(d.x,-.40,-.22,.03)*strip(u,-.50,.42,.10)*.8;',
      'vec3 day=mix(uZone*.80,vec3(1.04),.35+.5*u);',                                        // by day the room is bright, and the flags do the drawing
      'day*=1.-.80*strip(d.x,-.96,-.74,.03)*strip(u,-.8,.7,.1);day*=1.-.70*strip(d.x,.70,.86,.03)*strip(u,-.8,.6,.1);',
      'day=mix(day,vec3(1.,.36,.62),.75*strip(u,-.96,-.60,.08));day=mix(day,vec3(.28,.52,1.),.6*strip(d.x,-.46,-.28,.04));day+=.9*strip(u,.60,.90,.03)*strip(d.x,-.6,.5,.05);',
      'return mix(day,c,uNight);}',
      'vec3 film(float nv,float k){return .5+.5*cos(6.2832*(vec3(0.,.36,.68)+k+1.55*(1.-nv)*vec3(1.,1.12,1.28)));}',   // oil on water
      'vec3 molten(vec3 l,float s){l=l*s;return vec3(sin(l.y*1.7+l.z*2.3+sin(l.x*1.9)),sin(l.z*1.9+l.x*1.4+sin(l.y*2.1)),sin(l.x*2.2+l.y*1.2+sin(l.z*1.6)));}'].join('\n');

    var BONE_F = TOP + FINISH + [
      'uniform vec3 uEye;uniform vec4 uWin;uniform float uNight;', ROOM,
      'in float vFade;centroid in vec3 vP,vN,vL;uniform int uPass;uniform int uKind;uniform float uUnit,uGlow,uTime,uDim,uFine,uLone,uScan,uWire;uniform vec2 uRes;uniform sampler2D uScene,uBack;uniform vec3 uCoreA,uCoreB;out vec4 o;',
      'vec2 spot(vec3 p){float w=(uEye.z-p.z)/uEye.z;vec2 s=(uEye.xy*w+p.xy-uEye.xy)/w;return vec2((s.x-uWin.x)/uWin.z,1.-(s.y-uWin.y)/uWin.w);}',
      'vec3 seen(vec3 p){vec2 q=spot(p);float l=log2(max(1.,length(fwidth(q)*uRes)*.8));return pow(textureLod(uScene,clamp(q,vec2(.002),vec2(.998)),clamp(l,.4,5.)).rgb,vec3(2.2));}',
      'void main(){if(uPass==1)return;if(uPass==2){o=vec4(clamp(vFade,0.,1.)*.66*(1.-.85*mix(uCoreA,uCoreB,.5+vL.y)),1.);return;}',              // glass throws a colored shadow
      'vec3 V=normalize(uEye-vP),N=normalize(vN);float sy=uWin.y+(1.-spot(vP).y)*uWin.w;if(uKind<4?sy<uScan:sy>uScan)discard;',
      // X-ray: every wall it passes through adds up, brightest edge on, with the mesh itself drawn over the top
      'if(uKind==4){float e=exp((sy-uScan)/(uUnit*.10)),a=uWire>.5?.13+.6*e:.045+.42*pow(1.-abs(dot(N,V)),2.4)+.22*e;a*=1.+uGlow*.8;',
      'o=vec4(mix(vec3(.05,.13,.30),vec3(.62,.86,1.),uNight)*a,a*mix(1.,.3,uNight));return;}',
      'if(uKind==1){o=vec4(N,vP.z);return;}',                                                // what the far side looks like, for the way out
      // the colored heart inside each block
      'if(uKind==2){float nv=clamp(dot(N,V),0.,1.);vec3 m=molten(vL,4.2);float k=clamp(.5+vL.y*.9+m.x*.16+m.y*.12,0.,1.);vec3 b=mix(uCoreA,uCoreB,k);',
      'float f=sin(vL.x*61.+m.y*3.)*sin(vL.y*57.+m.z*3.)*sin(vL.z*59.+m.x*3.);',
      'float lit=.34+.5*clamp(dot(N,normalize(vec3(-.42,-.62,.8))),0.,1.)+.22*pow(1.-nv,2.);',
      'vec3 c=b*lit*(1.+.18*smoothstep(.35,.75,f));c+=b*(.20+uGlow*1.1)+vec3(1.,.92,.95)*uGlow*.30;c+=room(reflect(-V,N))*(.05+.35*pow(1.-nv,4.));',
      'o=vec4(finish(c*uDim),1.);return;}',
      'N=normalize(N+molten(vL+vec3(0.,uTime*.02,0.),4.6)*.055);',                           // poured, not machined
      // the inside of the back wall
      'if(uKind==3){vec3 M=-N;float nv=clamp(dot(M,V),0.,1.);float fr=.06+.94*pow(1.-nv,4.);vec3 Rb=reflect(-V,M);gG=rate(Rb);vec3 c=room(Rb)*film(nv,.1+vL.y*.2)*1.15+film(nv,.45)*pow(1.-nv,3.)*.25;float a=fr*mix(.42,.9,uNight);',
      'o=vec4(pow(finish(c),vec3(1.))*a*uDim,a*mix(.8,.55,uNight));return;}',
      // the front: bend what is behind, split its colors, then lay the reflections on top
      // along the outline the front meets the back, so the glass thins to nothing there
      'float nv=dot(N,V);if(nv<.05)N=normalize(N+V*(.05-nv));nv=clamp(dot(N,V),0.,1.);vec4 b=texture(uBack,gl_FragCoord.xy/uRes);float bl=length(b.xyz),have=smoothstep(.15,.75,bl)*smoothstep(.04,.26,nv),th=min(clamp(vP.z-b.w/max(bl,.15),0.,uUnit*1.5),uUnit*nv*2.4)*have;',
      'vec3 r1=refract(-V,N,.685),X=vP+r1*th*.9,N2=-N;vec4 e=texture(uBack,clamp(spot(X),0.,1.));N2=-normalize(mix(N,mix(b.xyz,e.xyz,smoothstep(.15,.75,length(e.xyz))),have)+1e-4);',
      'vec3 t=vec3(0.);for(int i=0;i<3;i++){float ior=1.40+float(i)*.055;vec3 r2=refract(r1,N2,ior);if(dot(r2,r2)<.01)r2=reflect(r1,N2);',
      'float bent=1.-dot(r2,-V);float m=smoothstep(.05,.42,bent);vec3 far=X+r2*uUnit*1.15;',
      'gG=rate(r2);t[i]=mix(seen(far)[i],room(r2)[i],r2.z>-.05?1.:m);}',
      'vec3 tint=mix(vec3(.93,.88,.97),mix(vec3(1.),uCoreA,.30),.5);t*=pow(tint,vec3(th/uUnit*mix(1.5,.9,uNight)));',
      't+=uCoreA*uGlow*(.16+uLone*(.08+.50*clamp(th/uUnit,0.,1.)));',                         // the tail has no colored heart, so the light fills the glass itself
      'vec3 R=reflect(-V,N);gG=rate(R);float fr=.05+.95*pow(1.-nv,4.2);vec3 hue=film(nv,vL.y*.16+vL.x*.10+uTime*.012);',
      'vec3 c=t*(1.-fr*.85)+room(R)*mix(vec3(1.),hue*1.7,.42)*(fr+.05);',
      'c+=hue*pow(1.-nv,2.4)*mix(.08,.20,uNight);',
      'vec3 H=normalize(normalize(vec3(-.42,-.62,1.))+V);c+=vec3(1.)*pow(max(dot(N,H),0.),420./(1.+gG*30.))*2.2/(1.+gG*12.);',
      'c=mix(c,c*vec3(.80,.78,.90),(1.-uNight)*pow(1.-nv,1.6));',                            // by day the edges hold the drawing
      'o=vec4(finish(c*mix(1.,uDim,.5)),1.);}'].join('\n');

    // The cord: a lit fiber through the middle, with impulses running along it.
    var CORD_V = TOP + VIEW + PLACE + [
      'layout(location=0) in vec2 a;uniform highp sampler2D uPath;uniform float uThick;out vec3 vP,vN;out float vS;',
      'void main(){int j=int(a.x),last=textureSize(uPath,0).x-1;vec4 P=texelFetch(uPath,ivec2(j,0),0),A=texelFetch(uPath,ivec2(max(j-1,0),0),0),Z=texelFetch(uPath,ivec2(min(j+1,last),0),0);',
      'vec3 T=normalize(Z.xyz-A.xyz+vec3(1e-4)),X=normalize(cross(T,vec3(.1,.2,1.))),Y=cross(T,X);float g=a.y*6.28318;vN=X*cos(g)+Y*sin(g);vP=P.xyz+vN*uThick;vS=P.w;gl_Position=place(vP);}'].join('\n');
    var CORD_F = TOP + FINISH + [
      'in float vFade;in vec3 vP,vN;in float vS;uniform vec3 uEye;uniform int uPass;uniform vec3 uCoreA,uCoreB;uniform vec4 uBeat[6];uniform float uNight,uDim;out vec4 o;',
      'void main(){if(uPass>0){discard;}vec3 V=normalize(uEye-vP);float nv=clamp(dot(normalize(vN),V),0.,1.);float g=0.;for(int i=0;i<6;i++){float d=(vS-uBeat[i].x)/uBeat[i].y;g+=uBeat[i].z*exp(-d*d);}',
      'vec3 c=mix(uCoreA,uCoreB,.5+.5*sin(vS*1.3))*(.55+.5*nv)+vec3(1.,.95,1.)*(.12+g*1.7)*nv;o=vec4(finish(c),1.);}'].join('\n');

    // Dust in the light. Clouds of it hang around the spine, drift with the scroll and part for the pointer.
    var DUST_V = TOP + VIEW + [
      'uniform float uTime,uUnit,uPx,uNight,uEdge,uTravel,uFront,uBurst;uniform vec3 uBox;uniform vec4 uSlots[7];uniform int uMode;uniform vec3 uMouse;uniform vec3 uCoreA,uCoreB;out vec4 vC;',
      'float h(float n){return fract(sin(n*12.9898+4.1414)*43758.5453);}',
      'void main(){float i=float(gl_VertexID),a=h(i+.13),b=h(i+7.31),c=h(i+3.77),e=h(i+9.19),g=h(i+5.53);vec3 p;float span=uBox.z+260.,t=uTime*(.05+.10*c),ang=a*6.28318+t*(g>.5?1.:-1.);',
      'float keep=1.;',
      'if(uMode==0){float y=mod(b*span-uTravel*(.75+.5*e)-uTime*(4.+9.*c),span)-130.;',
      'float r=uUnit*(.75+pow(e,1.9)*2.3);p=vec3(uBox.x+cos(ang)*r,uBox.y+y,sin(ang)*r*.8);',
      'if(h(i+1.91)<.7){float cl=floor(h(i+2.2)*11.),r0=sqrt(-2.*log(a+1e-4)),a2=h(i+4.6)*6.28318,ca=h(cl+.7)*6.28318+uTime*.02*(h(cl+5.)>.5?1.:-1.),s=uUnit*(.16+.30*h(cl+8.3));',   // most of it gathers into drifting clouds
      'vec3 n=vec3(r0*cos(a2),r0*sin(a2)*1.5,(c-.5)*2.6)*s;y=mod(h(cl+.31)*span+n.y-uTravel*(.8+.35*h(cl+6.1))-uTime*5.,span)-130.;float R0=uUnit*(1.05+.75*h(cl+2.9));',
      'p=vec3(uBox.x+cos(ca)*R0+n.x,uBox.y+y,sin(ca)*R0*.8+n.z);p+=sin(p.yzx*(5.5/uUnit)+vec3(0.,2.,4.)+uTime*.25)*uUnit*.11;p+=sin(p.zxy*(13./uUnit)+cl)*uUnit*.045;a=fract(h(cl+3.3)+.2*a);keep=.35+.65*e;}else{',
      'float w=sin(p.y*.0071+ang+uTravel*.004)+sin(p.y*.0133-ang*2.-uTravel*.0021)+.6*sin(p.x*.011+uTime*.2)+.5*sin(p.y*.031+p.x*.027);keep=smoothstep(.35,1.5,w);}}',
      'else{vec4 s=uSlots[int(b*6.999)];float y=(e+g-1.);p=vec3(a*uWin.z,s.x+y*s.y*.47,(c-.5)*uUnit*2.);p.x=mod(p.x-uTravel*(.2+.3*c),uWin.z);p.y+=sin(uTime*.4+a*20.)*6.;',
      'float w=sin(p.x*.017+s.x)+sin(p.x*.031-y*3.);keep=smoothstep(0.,1.1,w)*step(1.,s.y);}',
      'p+=vec3(sin(uTime*.31+i),cos(uTime*.27+i*1.7),sin(uTime*.23+i*.6))*7.;',
      'vec2 m=p.xy-uMouse.xy;float d=length(m)+.01,f=uMouse.z*exp(-d*d/(uUnit*uUnit*.55));p.xy+=m/d*f*uUnit*.45;p.z+=f*uUnit*.4;',
      'vec2 q=p.xy-uBox.xy;p.xy+=normalize(q+.01)*uBurst*uUnit*(.2+g);',
      'float side=uFront>.5?step(0.,p.z):step(p.z,0.);keep*=side*smoothstep(uEdge+16.,uEdge+30.+uUnit*(.2+.7*h(i+6.6)),uEye.x+(p.x-uEye.x)*uEye.z/(uEye.z-p.z));',
      'gl_Position=proj(p);float big=pow(c,9.);gl_PointSize=uPx*(1.+1.3*g+3.6*big)*(1.+p.z/1600.)*step(.02,keep);if(keep<.02)gl_Position=vec4(2.,2.,2.,1.);',
      'vec3 k=mix(uCoreA,uCoreB,smoothstep(.25,.75,a+.25*sin(p.y*.006)));k=mix(k,vec3(.42,.20,1.),.6*step(.40,e));k=mix(k,vec3(1.),.45*step(.86,g));',
      'vC=vec4(mix(k*.55,k,uNight),keep*(.45+.55*sin(uTime*(.6+c*1.4)+i)*.5+.27));}'].join('\n');
    var DUST_F = TOP + FINISH + 'in vec4 vC;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float d=length(p),a=vC.a*smoothstep(1.,.62,d);o=vec4(finish(vC.rgb)*a,a);}';

    var FULL_V = '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,.99999,1.);}';
    var SKY_F = TOP + [
      'uniform vec4 uWin;uniform vec2 uRes;uniform vec3 uFill[7];uniform float uSeam[6];uniform float uTime,uNight,uAmp;uniform sampler2D uCast,uWords;uniform vec4 uLine,uShow;uniform vec3 uInk;uniform vec2 uBox;out vec4 o;',
      'void main(){vec2 q=gl_FragCoord.xy/uRes;vec2 p=vec2(q.x*uWin.z,uWin.y+(1.-q.y)*uWin.w);vec3 c=uFill[0];',
      'for(int k=0;k<6;k++){float y=uSeam[k]+sin(p.x*.0052+float(k)*2.-uTime*.5)*uAmp+sin(p.x*.013+uTime*.7)*uAmp*.3;c=mix(c,uFill[k+1],smoothstep(-.6,.6,p.y-y));}',
      // the two sentences: one either side of the spine, their letters shoved aside as it passes
      'if(uShow.w>0.){float d=dot(p-uLine.xy,uLine.zw);vec2 g=p-uLine.zw*sign(d)*uShow.z*exp(-abs(d)/uShow.w),w=vec2(g.x/uWin.z,(g.y-uBox.x)/uBox.y);',
      'if(w==clamp(w,0.,1.)){vec2 t=texture(uWords,w).rg;float k=d<0.?uShow.x:uShow.y;c=mix(c,uInk,k<.5?0.:k<1.5?t.r:t.g);}}',
      'vec3 s=texture(uCast,q).rgb;c=mix(c,c*c*mix(.62,.2,uNight),s*mix(.62,.8,uNight));o=vec4(c,1.);}'].join('\n');
    var BLUR_F = TOP + 'uniform sampler2D uCast;uniform vec2 uStep;uniform vec2 uRes;out vec4 o;' + [
      'void main(){vec2 q=gl_FragCoord.xy/uRes;vec3 s=vec3(0.);float t=0.;for(int i=-8;i<=8;i++){float w=exp(-float(i*i)/26.);s+=w*texture(uCast,q+uStep*float(i)).rgb;t+=w;}o=vec4(s/t,1.);}'].join('\n');
    var COPY_F = TOP + 'uniform sampler2D uCast;uniform vec2 uRes;out vec4 o;void main(){o=vec4(texture(uCast,gl_FragCoord.xy/uRes).rgb,1.);}';

    /* ------------------------------------------------ Bones
       Vertebrae modeled as math: every part is a distance to a rounded shape, melted into its
       neighbors. The surface is then found on a grid and pulled onto the exact shape, so the
       glass gets perfectly smooth normals and nothing has to be downloaded. One unit is the
       distance between two vertebrae; x goes across, y down the spine, z out of the back, and
       the cord runs through 0,0. This runs in a worker, so it must stand alone. */
    function sculpt(kind, step) {
      function melt(a, b, k) { var h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }
      function limb(x, y, z, a) {
        var dx = a[3] - a[0], dy = a[4] - a[1], dz = a[5] - a[2], t = ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        var ex = (x - a[0] - dx * t) * (a[8] || 1), ey = y - a[1] - dy * t, ez = (z - a[2] - dz * t) * (a[9] || 1);
        return Math.sqrt(ex * ex + ey * ey + ez * ez) - (a[7] + (a[6] - a[7]) * (1 - t) * (1 - .55 * t));   // flares at the root and sharpens to a tip
      }
      function block(x, y, z, a, b, h, cz, inset) {                                // the weight-bearing drum: waisted, rimmed, slightly dished
        var yy = Math.min(1, y * y / (h * h)), w = 1 - .15 * (1 - yy), X = x / (a * w), Z = (z - cz) / (b * w), k = Math.sqrt(X * X + Z * Z);
        var side = (k - 1) * Math.min(a, b) * w, back = z - cz - b * .74, r = .075;
        var m = Math.max(.12 - Math.abs(side - back), 0) / .12; side = Math.max(side, back) + m * m * .03;
        var end = Math.abs(y) - (h - .045 * Math.max(0, 1 - k * k));
        side += r + inset; end += r + inset;
        return Math.min(Math.max(side, end), 0) + Math.hypot(Math.max(side, 0), Math.max(end, 0)) - r;
      }
      // Each limb: from x y z, to x y z, its radius at either end, then how much it's flattened across and front to back.
      var S = {
        neck:  { a: .47, b: .35, h: .375, cz: -.42, box: [1.05, .85], limbs: [
          [.30, -.04, -.22, .38, -.03, .06, .10, .10], [.38, -.03, .06, 0, .07, .40, .11, .09, 1], [0, .07, .40, .03, .20, .70, .13, .085, 1.2], [0, .16, .62, .20, .34, .92, .10, .055],
          [.34, -.02, -.14, .60, -.03, -.16, .13, .075], [.36, .02, .06, .64, .02, .00, .14, .07], [.58, -.02, -.14, .86, -.13, -.06, .09, .045], [.36, -.06, .08, .47, -.38, .07, .16, .062, 1, 1.3], [.35, .02, .14, .40, .40, .24, .16, .062, 1, 1.3]] },
        chest: { a: .57, b: .45, h: .425, cz: -.53, box: [1.25, 1.05], limbs: [
          [.34, -.14, -.22, .35, -.13, .1, .115, .11], [.35, -.1, .1, 0, .06, .42, .12, .12, 1], [0, .06, .42, 0, .36, .82, .17, .088, 1.4], [0, .36, .82, 0, .82, 1.12, .088, .055, 1],
          [.36, -.1, .12, .74, -.17, .28, .22, .10, 1, 1.3], [.74, -.17, .28, 1.13, -.42, .44, .10, .042, 1, 1], [.33, -.14, .12, .47, -.50, .16, .17, .06, 1, 1.3], [.28, .04, .24, .37, .48, .32, .17, .06, 1, 1.3]] },
        waist: { a: .69, b: .51, h: .435, cz: -.59, box: [1.32, .95], limbs: [
          [.38, -.13, -.2, .40, -.1, .1, .14, .13], [.40, -.06, .1, 0, .08, .44, .13, .13, 1], [0, .02, .46, 0, .06, .90, .17, .10, 1.5], [0, .20, .46, 0, .34, 1.06, .17, .075, 1.3],
          [.40, -.1, .08, .78, -.16, .12, .23, .11, 1, 1.3], [.78, -.16, .12, 1.20, -.38, .26, .11, .046, 1, 1], [.38, -.12, .16, .55, -.50, .26, .19, .068, 1.1], [.30, .06, .26, .40, .52, .38, .18, .068, 1.1]] },
        base:  { box: [1.15, 2.75] }
      }[kind];
      function shape(x, y, z, inset) {
        x = Math.abs(x);
        var d, i;
        if (kind === 'base') {                                                     // the sacrum: five fused into a wedge, four pairs of windows, a tail
          var t = Math.max(0, Math.min(1, (y + .42) / 1.95)), cz = -.5 + .42 * Math.sin(t * 2.3) * t , half = .86 * Math.pow(Math.max(0, Math.cos(t * 1.5708)), 1.25) + .15, deep = .36 * Math.pow(1 - t, .8) + .11;
          var qx = x / half, qz = (z - cz - .1) / deep, kk = Math.pow(Math.pow(qx, 2.6) + Math.pow(Math.abs(qz), 2.6), 1 / 2.6);
          d = (kk - 1) * deep; d = -melt(-d, .30 + y + .10 * Math.min(1, Math.abs(x)), .42); d = -melt(-d, 1.55 - y, .2);
          d = melt(d, block(x, y, z, .62, .46, .36, -.5, 0), .16);
          for (i = 0; i < 4; i++) { var yy = .12 + i * .36, hole = Math.hypot(x - (.40 - i * .065), y - yy) - (.105 - i * .014); d = -melt(-d, hole, .09); }
          for (i = 0; i < 4; i++) d = melt(d, limb(x, y, z, [0, .0 + i * .36, -.05 + .12 * Math.sin(i * .8), 0, .1 + i * .36, .18 + .16 * Math.sin(i * .8) - i * .03, .10, .07 - i * .006]), .12);
          d = melt(d, limb(x, y, z, [.32, -.2, 0, .34, -.5, .1, .12, .09]), .1);
          d = melt(d, limb(x, y, z, [0, 1.62, -.06, 0, 1.86, -.16, .17, .13, .72]), .07);
          d = melt(d, limb(x, y, z, [0, 1.98, -.22, 0, 2.12, -.32, .115, .09, .8]), .05);
          return melt(d, limb(x, y, z, [0, 2.24, -.4, 0, 2.34, -.5, .075, .05]), .04);
        }
        var X = x / S.a, Z = (z - S.cz) / S.b, Y, sway = Math.sin(y * 7 + z * 4) * Math.sin(z * 6 - x * 3);
        if (inset) {                                                               // the heart: a soft block of color, and the gel of the disc below
          Y = y / (S.h * .80); X /= .80; Z /= .74; X *= X; Y *= Y; Z *= Z;
          d = (Math.pow((X + Z) * (X + Z) + Y * Y * Y, .22) - 1) * .26 + .02 * sway;
          Y = (y - .5) / .05; X = x / (S.a * .74); Z = (z - S.cz) / (S.b * .70);
          return Math.min(d, (Math.sqrt(X * X + Y * Y + Z * Z) - 1) * .05);
        }
        d = block(x, y, z, S.a, S.b, S.h, S.cz, 0);
        for (i = 0; i < S.limbs.length; i++) d = melt(d, limb(x, y, z, S.limbs[i]), .15);
        d += .011 * sway + .007 * Math.sin(x * 11 + y * 5) * Math.sin(y * 9 - z * 7);   // poured by hand
        X = Math.sqrt(X * X + Z * Z) / .90; Y = Math.max(Math.abs(y - .5) - .035, 0);    // the disc that sits under it
        Z = Math.max((X - 1) * S.b * .9 + .035, 0);
        return melt(d, Math.sqrt(Y * Y + Z * Z) - .035, .08);
      }
      function mesh(inset) {
        var B = S.box, nx = Math.ceil(B[0] * 2 / step) + 2, y0 = kind === 'base' ? -.75 : -B[1], ny = Math.ceil((B[1] - y0) / step) + 2, nz = Math.ceil(2.6 / step) + 2, x0 = -nx * step / 2, z0 = -1.2;
        var f = new Float32Array(nx * ny * nz), i, j, k, c, e = .004, at = new Int32Array(nx * ny * nz).fill(-1), v = [], idx = [];
        for (k = 0, c = 0; k < nz; k++) for (j = 0; j < ny; j++) for (i = 0; i < nx; i++, c++) f[c] = shape(x0 + i * step, y0 + j * step, z0 + k * step, inset);
        var sx = 1, sy = nx, sz = nx * ny, corner = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
        for (k = 0; k < nz - 1; k++) for (j = 0; j < ny - 1; j++) for (i = 0; i < nx - 1; i++) {
          c = i + j * sy + k * sz;
          var px = 0, py = 0, pz = 0, n = 0;
          for (var q = 0; q < 12; q++) {
            var a = edges[q][0], b = edges[q][1], fa = f[c + corner[a]], fb = f[c + corner[b]];
            if (fa < 0 === fb < 0) continue;
            var t = fa / (fa - fb);
            px += (a & 1) + ((b & 1) - (a & 1)) * t; py += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
          }
          if (!n) continue;
          var x = x0 + (i + px / n) * step, y = y0 + (j + py / n) * step, z = z0 + (k + pz / n) * step, gx, gy, gz, gl;
          for (q = 0; q < 4; q++) {                                                // onto the surface, and its exact direction there
            gx = shape(x + e, y, z, inset) - shape(x - e, y, z, inset); gy = shape(x, y + e, z, inset) - shape(x, y - e, z, inset); gz = shape(x, y, z + e, inset) - shape(x, y, z - e, inset);
            gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
            if (q < 3) { var m = Math.max(-step, Math.min(step, shape(x, y, z, inset) / (gl / (2 * e)))) / gl; x -= gx * m; y -= gy * m; z -= gz * m; }
          }
          at[c] = v.length / 6; v.push(x, y, z, gx / gl, gy / gl, gz / gl);
        }
        function quad(a, b, c2, d, flip) { if (a < 0 || b < 0 || c2 < 0 || d < 0) return; if (flip) idx.push(a, b, c2, a, c2, d); else idx.push(a, c2, b, a, d, c2); }
        for (k = 1; k < nz - 1; k++) for (j = 1; j < ny - 1; j++) for (i = 1; i < nx - 1; i++) {
          c = i + j * sy + k * sz; var s = f[c] < 0;
          if (s !== f[c + sx] < 0) quad(at[c], at[c - sy], at[c - sy - sz], at[c - sz], s);
          if (s !== f[c + sy] < 0) quad(at[c], at[c - sz], at[c - sx - sz], at[c - sx], s);
          if (s !== f[c + sz] < 0) quad(at[c], at[c - sx], at[c - sx - sy], at[c - sy], s);
        }
        return { v: new Float32Array(v), i: new Uint32Array(idx) };
      }
      return { kind: kind, shell: mesh(0), core: kind === 'base' ? null : mesh(.1) };
    }

    function lin(hex) { return [1, 3, 5].map(function (i) { var c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }); }
    function raw(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16) / 255; }); }
    function flat(list) { return new Float32Array([].concat.apply([], list)); }

    /* ------------------------------------------------ Letters: the font's own outlines, given depth and a rounded edge */
    var GLYPHS = {p:[497,['HAB1/xwALwEcABACpwAQAqcAawGuAGsBtACTAb0AtQHIANIB1ADqAeQA/QH1AAsCCQEVAh8BGwI4AR0CWAEaAnUBEAKQAf8BpwHoAboBygHKAaYB0wGFAdoBYAHeATcB3wEKAd4B3ADaAbIA0wGNAMkBbAC5AUYApQEoAI4BEQB0AQEAWQH3/zsB9P8jAfb/DgH8//oABwDoABYA2QApAMwAQADAAFwAtwB8ALAAoACnAKAAsABkALgAKAC6APH/ugB1/w==','AQF5AA8BewAbAYEAJAGKADABoAA4Ab0APAHhAD4BCwE8ATcBNwFcAS4BeAEjAY0BGgGWAQ8BnAECAZ4B9ACbAeYAkwHaAIYBzwB1AcYAYQG/AEoBugAwAbkAFAG5AAYBugDsAL0A1ADCAL8AyACsANAAnADYAJAA4gCGAOwAfgD3AHoA'],'DAsKJSQjJyYlDg0MCgkIIyIhKSgnISAfERAPExIRHx4dCAcGFhUUHBsaDw4MKyopJyUjGBcWDAoIGhkYFBMRIyEfHx0cCAYFLy4tEQ8MKyknGDg3Ghg3Gjc2HBo2HDY1HDU0Hxw0Ix80JyM0JzQzJzMyJzIxJzFRJ1FQJ1BPJ09OJ05NKydNK01MK0xLLCtLLEtKLEpJLElILEhHLEdGOTgYORgWOjkWOhYUOzoUOxQRPDsRPBEMPTwMPQwIPj0IPz4IQD8IQUAIQkEIQ0IIQwgFREMFRUQFRQUERkUEADAvLEYELy0sBAMCBAIBLAQBAC8sLAEA'],r:[349,['HAAAABwAJAEcABACqAAQAqgAQwGwAEMBswB2AboAoQHDAMQBzwDfAd0A9QHtAAQC/wAPAhIBFQInARcCPQEUAlQBDAJNAVwBPwFjATABaAEVAWsBAgFpAfEAZAHjAFwB1wBQAc0AQQHFAC4BvwAXAbwA/QC7AN8AuwAAAA=='],'ExIREA8ODQwLCwoJEA4NCQgHDQsJBwYFEA0JExEQExAJFBMJFAkHFRQHFhUHFxYHGBcHGRgHGQcFGhkFGgUEGxoEHBsEHRwEBAMCBAIBHQQBAB4dHQEA'],a:[472,['kwDz/3AA9/9QAAIAPgANAC0AHAAgAC4AFQBEAA8AXQANAHoADwCXABUAsQAeAMcAMwDiAEwA+ABqAAkBigAWAaoAHwHIACgB4AAuAfMANAECATkBEwFCAR4BTAEjAVgBJQFoASMBeQEeAYcBFgGSAQsBmwH+AJ8B7gChAd0AngHNAJcBwACKAbYAdgGyAGUBsABQAbEAOAEeAEUBHgBqASIAiwErAKgBNwDCAUcA2QFZAOwBegACAp8AEQLIABoC9AAdAh8BGgJFARECZgECAoIB7gGYAdQBqgG0AbYBjgG+AWMBwAEyAcABxADAAYIAwAFCAMABAAA3AQAANwFGADcBjwAwAY8AKwFyACMBVgAXAT4ACAEoAPUAFQDgAAYAyQD8/68A9f8=','1wBsAOUAbgDyAHIA/wB7AAsBhgAVAZUAHQGmACIBvAAkAdQAJAEEATwBDQEyAQIBJgH4AAYB6gDmAOAAyADSALsAyQCyAL4AqwCwAKkAngCrAI4ArwCCALcAeADGAG8A'],'BAMCBgUEV1ZVCwoJSEdGVFNSRkVEVVQVLCsqCAcGAElIVRUURENCKikoEhEQKCcmV1UUVxQTVxMSWFcSDQwLNTQzAgEAFhVUDw4NWBIQWVgQWlkQWhAPMzIxNzY1CwkILi0sW1oPBgQCFxZUMC8uREJBOTg3XFsPSEZEXA8NGBdULCooXVwNMzEwAgBICwgGXQ0LJiUkPj08Pz48JiQjKCYjKCMiPzw7QD87QDs6LCgiLCIhLiwhLiEgLiAfMC4fMB8eMB4dMB0cMzAcMxwbMxsaNTMaNRoZNzUZNxkYXl0LX14LOTcYORhUXwsGXwYCXwJIYF9IYWBIYUhESmFES0pETEtETUxETk1ETkRBT05BUE9BUEFAUVBAUlFAVFJAVEA6OjlU'],n:[487,['HAAAABwANwEcABACogAQAqIASAGqAEgBrgB3AbQAoAG+AMIBywDfAdsA9gHuAAcCBQETAh8BGwI9AR0CYAEaAn0BEAKWAf8BqgHoAboByQHFAaQBzAF3Ac4BQwHOAQAAMAEAADABIwEvAUQBKwFfASUBdAEcAYIBDwGLAf8AjgHwAIwB4wCFAdgAeQHOAGkBxwBUAcEAPAG9AB4BuwD9ALoA2AC6AAAA'],'DAsKDg0MEhEQCgkIEA8OFBMSCAcGFhUUDgwKEhAOCggGFhQSCgYFEg4KBAMCBAIBBQQBACkoAQAoASgnAScmBQEmBSYlBSUkCgUkCiQjCiMiCiIhCiEgCiAfCh8eCh4dCh0cEgocFhIcFhwbFhsaFhoZGRgXGRcW'],v:[469,['hwAAAAIAEAKpABAC6gCFAO4AhQAzARAC0wEQAk4BAAA='],'BgUEBwYEBwQDAAcDAwIBAwEA'],e:[467,['+QDz/88A9f+qAPz/igAIAG8AFwBXACoARABAADQAWQAnAHYAHgCUABUAxwASAP0AFQA1AR4AagEnAIsBMwCpAUMAxgFWAN8BbQD0AYgABgKmABMCyQAaAvEAHQIYARsCOgETAlgBCAJyAfcBiAHjAZsBygGqAa4BtAGOAbsBbAG+AUYBvQEeAbgB9ACuAO0ArgDjALIAwAC3AKQAwACOAMoAfQDXAHIA5wBqAPkAaAAJAWoAFgFwACEBeQAoAYYALQGUADABpQAxAcsAwQHBAMMBngDAAXsAtQFYAKMBOACSASUAfQEUAGQBBgBFAfv/IgH1/w==','KwFBASsBSgEpAWIBJQF1AR8BhgEYAZIBDQGbAQABoAHxAKIB4QCgAdMAmgHIAJABuwB5AbMAXAGvAD0B'],'OTg3BwYFGxoZNTQzOzo5BQQDEhEQHRwbCQgHFBMSEA8OGRgXHx4dAwIBNzY1IiEgFhUUADw7Dg0MGRcWIB8dCwoJOzk3AwEABwUDHRsZFBIQNzUzMzIxID49Pz4gPyAdQD8dQUAdQR0ZQkEZQ0IZQxkWREMWRUQWRkUWRhYUR0YUSEcUSBQQSUgQSRAOSkkOMzEwNzMwNzAvNy8uOzcuOy4tOy0sADssACwrACsqACopAwApAykoAygnBwMnBycmCQcmIiA9CSYlDgwLS0oOSw4LCSUkCwkkSwskSyQjIyI9Iz1L'],c:[465,['+gDz/9IA9f+tAP3/jgAIAHIAGQBaACwARgBEADUAXgAoAHsAHgCaABUAzAASAAIBFQA5AR4AbAEoAI0BNQCrAUUAxwFZAOABcQD1AYwABgKsABMC0AAaAvgAHQIcARsCPAEVAlgBCwJwAf0BjAHmAaEBywGwAawBuAGJAboBZAG2AT4BKgExASwBUgEoAW4BIQGEARYBlQEHAaAB9ACjAeQAoAHWAJkBygCNAcEAfAG6AGcBtQBOAbIAMQGxAA8BsgDsALUAzgC5ALMAvwCcAMcAigDSAHwA3QBxAOsAawD7AGkACwFrABkBcgAjAX4ALgGUADMBsAA0Ac0AMgHpAMEB3gDFAbMAwgGJALwBbgCyAVUApAE9AJMBKAB9ARYAYwEHAEUB/P8iAfX/'],'RENCRkVEGhkYSEdGBgUECAcGExIRERAPBAMCIB8eHRwbSklIDw4NGBcWFRQTQkFAAgEACgkIGxoYHh0bRkRCAEpIGBYVDQwLCAYEIiEgExEPQD8+QD49QkA9Qj08RkI8Rjw7SEY7SDs6SDo5AEg5ADk4ADg3AgA3Ajc2AjY1BAI1BDU0IyIgIyAeJCMeJB4bJSQbJRsYJiUYJyYYJxgVKCcVKSgVKRUTKikTKyoTKxMPLCsPCwoIBDQzCAQzCDMyLA8NLSwNLi0NCDIxLg0LLy4LMC8LMTALMQsI'],h:[486,['HAAAABwAJAEcALICugCyAroARAK5ACsCuAAMArEAwgGoAHoBpABaAaEAPwGqAD8BsQBxAbkAnQHEAMEB0gDfAeMA9gH2AAgCDQETAiYBGwJBAR0CYwEZAoABDwKYAf0BrAHkAbgBywHCAawByAGJAc0BYAHOATMBzgEAADABAAAwASIBLwFEASsBYAElAXQBHAGCARABigEAAY0B8gCLAeUAhAHaAHkB0ABpAcgAVQHCADwBvgAfAbsA/gC6ANgAugAAAA=='],'EhEQFBMSFxYVGRgXEA8OGxoZFRQSDg0MHRwbEhAOBwYFGRcVBQQDDgwLHRsZFRIOCAcFBQMCCQgFGRUOADAvAQAvAS8uAS4tCgkFHRkOBQIBCgUBCgEtCwotCy0sCywrDgsrDisqDiopDikoDignDicmDiYlHQ4lHSUkHSQjHSMiHSIhHSEgIB8eIB4d'],l:[212,['HAAAABwAsgK5ALICuQAAAA=='],'AAMCAgEA'],s:[452,['6ADz/8QA9f+jAPn/hgABAGsADABUABkAQAAqADAAPQAjAFMAGgBrABYAhgAVAKMAGADCAKIAzgCjALAAqACVALEAfwDAAG4A0wBkAOsAYAD/AGMAEAFqABgBcwAdAX4AHwGMABwBnwAUAa8ABwG8APQAyADcANIAvgDeAJsA6gB7APYAXgAEAUUAFQEwACkBIQBAARcAXQEUAH4BFwCeAR8AugEtANQBQADpAVcA+wF0AAoClAAVArgAGwLgAB0CBgEbAikBFQJKAQoCZwH7AX8B5gGTAc0BngG2AaQBnAGnAX4BpQFdAR4BTQEeAWgBGgGAARABkwECAaEB8QCqAdwArQHGAKoBtgCiAawAlAGpAIQBrAB1AbQAaAHBAF0B1ABUAeoASwEGAUEBQwEqAWEBGgF8AQgBlAHyAKgB1gCxAcEAtgGqALgBjwC1AXIArgFXAKEBPgCPASkAeAEWAFwBBwA7Afz/FAH1/w=='],'UVBPCAcGNzY1BgUECgkIDAsKVlVUJCMiOTg3U1JRKikoBAMCKCcmWFdWLCsqJiUkNTQzIiEgTk1MMzIxLi0sAgEAIB8eMTAvWllYUU9OVlRTCggGTkxLS0pJOTc1BgQCLy4sJiQiKigmAgBaOzo5Dg0MNTMxPDs5PDk1PTw1PTUxPj0xPz4xPzEvQD8vQUAvQS8sQkEsQ0IsQywqU1FODgwKDw4KWlhWREMqRComDwoGEA8GEAYCERACEhECExICEwJaFBNaFRRaFhVaFlpWFxZWIiAeGBdWGFZTRCYiRUQiRkUiRiIeR0YeSEceSUgeSR4dSR0cS0kcSxwbSxsaTksaThoZGFNOThkY'],t:[315,['3gD2/7YA+f+SAAIAdAARAFwAJgBIAEAAOgBiADIAiQAvALcALwCWAQQAlgEEAPwBDAD8ASgAAQI+AAsCTgAZAlgALQJgAEYCZQBlAmgAfgLKAH4CygAQAikBEAIpAZIBygCSAcoAzwDMALgA0QClANkAmADkAI4A8QCIAP8AhgAVAYoAKQGTACkBAQAUAfz/AAH4/w=='],'DQwLJCMiBQQDACQiAwIBBwYFFBMSDQsKDQoJFBIRDg0JAQAiFRQRFREQFRAPCAcFDw4JIiEgIiAfBQMBIh8eASIeAR4dGBcWGBYVAR0cBQEcBRwbCAUbCBsaCBoZGBUPGA8JGRgJGQkI'],u:[483,['pwDz/4UA9v9oAAEATwASADwAKwAvAEQAJQBiAB8AhQAaAKwAGQDZABkAEAK3ABACtwDrALgAyQC8AK8AwgCbAMwAjgDXAIYA5gCDAPYAhgAEAY4ADwGbABkBrgAhAcUAJgHiACkBBAEqASwBKgEQAsgBEALIAfEAyAEAAEEBAABBAcgAOQHIADUBmAAuAW4AJAFMABYBLwAGARkA8gAIANsA/P/CAPX/'],'KCcmACkoBQQDAwIBJiUkBwYFJCMiAQAoCQgHKCYkBQMBJCIhCQcFASgkBQEkIB8eIB4dISAdHBsaHRwaHRoZHRkYIR0YIRgXJCEXJBcWJBYVJBUUJBQTJBMSJBIRBSQRBREQBRAPBQ8OCQUOCQ4NCQ0MDAsKDAoJ']};
    var DEPTH = .2, EDGE = .011, shapes = {}, letters = [];
    function bytes(b64) { var s = atob(b64), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
    function solid(ch) {
      var g = GLYPHS[ch], out = [], rings = [], i, k;
      function v(p, n) { out.push(p[0], p[1], p[2], n[0], n[1], n[2]); }
      g[1].forEach(function (code) {
        var b = new Int16Array(bytes(code).buffer), c = [];
        for (var i = 0; i < b.length; i += 2) c.push([b[i] / 1000, -b[i + 1] / 1000]);
        rings.push(c);
      });
      var face = [], STEPS = 4, prof = [];
      for (k = 0; k <= STEPS; k++) { var q = k / STEPS * Math.PI / 2; prof.push([EDGE * (1 - Math.sin(q)), -EDGE * (1 - Math.cos(q)), Math.sin(q), Math.cos(q)]); }
      for (k = STEPS; k >= 0; k--) { var p = prof[k]; prof.push([p[0], -DEPTH - p[1], p[2], -p[3]]); }        // inset, z, outward, forward
      rings.forEach(function (c) {
        var n = c.length, e = c.map(function (p, i) { var q = c[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; });   // outward, with y down
        var mit = c.map(function (p, i) { var a = e[(i + n - 1) % n], b = e[i], g = Math.max(1 + a[0] * b[0] + a[1] * b[1], .35); return [(a[0] + b[0]) / g, (a[1] + b[1]) / g, g]; });
        c.forEach(function (p, i) { face.push([p[0] - mit[i][0] * EDGE, p[1] - mit[i][1] * EDGE]); });
        c.forEach(function (p, i) {
          var j = (i + 1) % n, ends = [[i, (i + n - 1) % n], [j, j]].map(function (s, side) {
            var other = e[s[1]], mine = e[i], soft = other[0] * mine[0] + other[1] * mine[1] > .8, nx = mine[0], ny = mine[1];
            if (soft) { nx += other[0]; ny += other[1]; var l = Math.hypot(nx, ny); nx /= l; ny /= l; }
            return [c[s[0]], mit[s[0]], nx, ny];
          });
          for (var k = 0; k < prof.length - 1; k++) {
            var quad = [[0, k], [1, k], [1, k + 1], [0, k], [1, k + 1], [0, k + 1]];
            quad.forEach(function (w) { var s = ends[w[0]], f = prof[w[1]]; v([s[0][0] - s[1][0] * f[0], s[0][1] - s[1][1] * f[0], f[1]], [s[2] * f[2], s[3] * f[2], f[3]]); });
          }
        });
      });
      var t = bytes(g[2]);
      for (i = 0; i < t.length; i++) v([face[t[i]][0], face[t[i]][1], 0], [0, 0, 1]);
      for (i = 0; i < t.length; i++) v([face[t[i]][0], face[t[i]][1], -DEPTH], [0, 0, -1]);
      return out;
    }

    /* ------------------------------------------------ GPU plumbing */
    var P = {}, bones = {}, vaoType, vaoCord, pathTex, depthTex, depthBuf, scene, still, sharp, backs, castA, castB, SUN = 2048, RINGS = 180, SIDES = 10, halfFloat = false, ready = 0;
    function program(name, v, f) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) {
        var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); gl.attachShader(p, h);
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(name + ' ' + gl.getShaderInfoLog(h));
      });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ' ' + gl.getProgramInfoLog(p));
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
      P[name] = { p: p, u: u };
    }
    function texture(w, h, inner, format, type, filter) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    function target(w, h, o) {                                                     // o: format, type, filter, depth, samples
      o = o || {};
      var t = { w: w, h: h, fb: gl.createFramebuffer() };
      if (!o.samples) t.tex = texture(w, h, o.inner || gl.RGBA8, gl.RGBA, o.type || gl.UNSIGNED_BYTE, o.filter || gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      if (o.samples) { t.c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, t.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, o.samples, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, t.c); }
      else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      if (o.deep) {
        t.z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, t.z);
        if (o.samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, o.samples, gl.DEPTH_COMPONENT24, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.z);
      }
      return t;
    }
    function drop(t) { if (t) { if (t.tex) gl.deleteTexture(t.tex); if (t.c) gl.deleteRenderbuffer(t.c); if (t.z) gl.deleteRenderbuffer(t.z); gl.deleteFramebuffer(t.fb); } }
    function mesh(v, idx) {
      var m = { vao: gl.createVertexArray(), n: idx.length };
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return m;
    }
    var began = 0, took = 0, molds = {};                                                                // sculpted once, kept in case the GPU needs them again
    function cast(r) { molds[r.kind] = r; bones[r.kind] = { shell: mesh(r.shell.v, r.shell.i), core: r.core && mesh(r.core.v, r.core.i) }; ready = Object.keys(bones).length; if (ready === 4) { took = took || performance.now() - began; born = 0; if (pieces) { paint(); wake(); } } }
    function carve() {
      var kinds = ['chest', 'neck', 'waist', 'base'], step = Math.min(innerWidth, innerHeight) < 600 ? .04 : .035;
      if (Object.keys(molds).length === 4) return kinds.forEach(function (k) { cast(molds[k]); });
      began = performance.now();
      try {
        var url = URL.createObjectURL(new Blob(['var sculpt=' + sculpt + ';onmessage=function(e){var r=sculpt(e.data[0],e.data[1]),t=[r.shell.v.buffer,r.shell.i.buffer];if(r.core)t.push(r.core.v.buffer,r.core.i.buffer);postMessage(r,t);};'], { type: 'text/javascript' }));
        kinds.forEach(function (k) { var w = new Worker(url); w.onmessage = function (e) { cast(e.data); w.terminate(); }; w.onerror = function () { w.terminate(); cast(sculpt(k, .05)); }; w.postMessage([k, step]); });
      } catch (e) { kinds.forEach(function (k) { cast(sculpt(k, .05)); }); }
    }
    function setup() {
      program('type', LETTER_V, LETTER_F); program('bone', BONE_V, BONE_F); program('cord', CORD_V, CORD_F); program('dust', DUST_V, DUST_F); program('sky', FULL_V, SKY_F); program('blur', FULL_V, BLUR_F); program('copy', FULL_V, COPY_F);
      halfFloat = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
      var grid = [], idx = [], i, j;
      for (j = 0; j < RINGS; j++) for (i = 0; i <= SIDES; i++) grid.push(j, i / SIDES);
      for (j = 0; j < RINGS - 1; j++) for (i = 0; i < SIDES; i++) { var a = j * (SIDES + 1) + i, b = a + SIDES + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      vaoCord = gl.createVertexArray(); gl.bindVertexArray(vaoCord);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
      pathTex = texture(RINGS, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST);
      var all = [];
      Object.keys(GLYPHS).forEach(function (ch) { var s = solid(ch); shapes[ch] = { first: all.length / 6, count: s.length / 6, wide: GLYPHS[ch][0] / 1000 }; for (var i = 0; i < s.length; i++) all.push(s[i]); });
      vaoType = gl.createVertexArray(); gl.bindVertexArray(vaoType);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindVertexArray(null);
      depthTex = texture(SUN, SUN, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      depthBuf = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, depthBuf);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      scene = still = sharp = backs = castA = castB = words2 = null; bones = {}; ready = 0; pieces = false;
      carve();
    }

    /* ------------------------------------------------ Where everything goes */
    var H = 0, dpr = 1, level = 0, narrow = false, phone = false, D = 1500, em = 100, base1 = 0, left0 = 0, pieces = false, nameTop = 0, nameEnd = 0;
    var U = 150, edge = 0, midX = 0, length = 0, runs = [];
    // Three from the neck, twelve from the chest, five from the waist, and the sacrum.
    var BACK = ['neck', 'neck', 'neck'].concat(Array(12).fill('chest'), Array(5).fill('waist'), ['base']), N = BACK.length;
    var SIZE = BACK.map(function (k, i) { return k === 'neck' ? .82 + i * .05 : k === 'chest' ? .95 + (i - 3) * .011 : k === 'waist' ? 1.09 + (i - 15) * .016 : 1.12; });
    var along = [0];                                                               // how far down the spine each one sits, in units
    for (var b = 1; b < N; b++) along.push(along[b - 1] + (SIZE[b - 1] + SIZE[b]) / 2 * (BACK[b] === 'neck' ? .86 : BACK[b] === 'base' ? 1 : .985));

    function layout() {
      survey();
      narrow = W < 1100; phone = W < 700;
      H = Math.min(innerHeight + OVER * 2, docH);
      D = Math.max(1000, Math.min(1500, W * 1.05));
      var off = scrollY, box = main.getBoundingClientRect();
      edge = narrow ? -999 : box.right - parseFloat(getComputedStyle(main).paddingRight);

      em = parseFloat(getComputedStyle(h1).fontSize);                              // the letters stand where the heading's words are
      var old = letters; letters = [];
      words.forEach(function (w, line) {
        var b = w.getBoundingClientRect(), x = b.left, y = b.top + off + b.height / 2 + em * .33;
        if (!line) { base1 = y; left0 = x; }
        w.textContent.toLowerCase().split('').forEach(function (ch) {
          var s = shapes[ch], was = old[letters.length];
          letters.push({ ch: ch, x: x, y: y, line: line, cx: x + s.wide * em / 2, cy: y - em * .28, w: s.wide * em, rx: was ? was.rx : 0, ry: was ? was.ry : 0, z: was ? was.z : 0, vx: 0, vy: 0, vz: 0, spin: 0 });
          x += (s.wide - .022) * em;
        });
      });
      nameTop = base1 - em * 1.2; nameEnd = base1 + em * 1.6;

      U = narrow ? Math.min(W * .27, phone ? 112 : 136) : Math.min((W - edge) * .365, innerHeight * .205, 230);
      midX = narrow ? W / 2 : edge + (W - edge) * .535;
      length = along[N - 1] * U;
      runs = narrow ? slots.map(function (s, k) {                                  // no room beside the text: it crosses the gaps between sections instead
        var r = s.getBoundingClientRect();
        return { y: r.top + off + r.height * .5, h: r.height, at: (W / 2 / U + 1.1) + (along[N - 1] + 2.1 - W / U - .9) * k / (slots.length - 1) };
      }) : [];
      if (grip) grip.style.left = edge + 10 + 'px';

      var cap = [2, 1.5, 1.1, .8][level];
      dpr = Math.min(devicePixelRatio || 1, cap, Math.sqrt(9e6 / (W * H)));          // and never more than nine million pixels
      var pw = Math.round(W * dpr), ph = Math.round(H * dpr), most = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), 8192);
      if (ph > most) { dpr *= most / ph; pw = Math.round(W * dpr); ph = most; }
      if (cv.width !== pw || cv.height !== ph || !castA) {
        cv.width = pw; cv.height = ph;
        [scene, still, sharp, backs, castA, castB].forEach(drop);
        scene = target(pw, ph, { deep: true, samples: Math.min(level < 2 ? 4 : 2, gl.getParameter(gl.MAX_SAMPLES)) });
        still = target(pw, ph); gl.bindTexture(gl.TEXTURE_2D, still.tex); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        sharp = target(pw, ph);
        var bh = level < 1 ? 1 : 2;
        backs = halfFloat ? target(Math.ceil(pw / bh), Math.ceil(ph / bh), { inner: gl.RGBA16F, type: gl.HALF_FLOAT, deep: true }) : null;
        var q = 4 * dpr; castA = target(Math.ceil(pw / q), Math.ceil(ph / q)); castB = target(Math.ceil(pw / q), Math.ceil(ph / q));
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      typeset();
      pieces = true;
    }

    /* ------------------------------------------------ The spine crosses the page, wiping from one sentence to the next */
    var set = null, words2 = null, act = { p: -1, e: 0, k: 1, z: 0, tilt: 0, yaw: 0, line: [0, 0, 1, 0], show: [0, 1, 0, 1], run: null };
    function typeset() {                                                           // both sentences in one picture: the first in red, the second in green
      set = null;
      if (getComputedStyle(hold).position !== 'sticky') return;
      var r = scn.getBoundingClientRect(), box = hold.getBoundingClientRect(), c = document.createElement('canvas'), x = c.getContext('2d'), k = Math.min(dpr, 4096 / W);
      set = { top: r.top + scrollY, h: box.height, run: r.height - box.height };
      c.width = Math.round(W * k); c.height = Math.round(box.height * k);
      x.fillRect(0, 0, c.width, c.height); x.scale(k, k); x.globalCompositeOperation = 'lighter';
      Array.prototype.forEach.call(hold.children, function (p, n) {
        var cs = getComputedStyle(p);
        x.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; x.letterSpacing = cs.letterSpacing; x.fillStyle = n ? '#0f0' : '#f00';
        var m = x.measureText('H'), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
        Array.prototype.forEach.call(p.querySelectorAll('span span'), function (w) { var b = w.getBoundingClientRect(); x.fillText(w.textContent.toLowerCase(), b.left, b.top - box.top + (b.height + up - down) / 2); });
      });
      if (!words2) words2 = texture(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
      gl.bindTexture(gl.TEXTURE_2D, words2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }
    function mix(a, b, t) { return a + (b - a) * t; }
    function sweep() {                                                             // out to one side, back across to the other, then home
      act.e = act.yaw = act.tilt = act.z = 0; act.k = 1; act.run = null;
      if (!set) return;
      var p = act.p, ih = innerHeight, mid = scrollY + ih / 2, a = ease((p + .17) / .47), b = ease((p - .44) / .34), c = narrow ? 0 : ease((p - .8) / .18);
      var swing = Math.sin(Math.PI * a) - Math.sin(Math.PI * b) + .5 * Math.sin(Math.PI * c), n = narrow ? .3 : .55, at;
      act.e = narrow ? +(a > 0 && b < 1) : a * (1 - c); act.k = 1 + n * act.e; act.z = D * (1 - 1 / act.k); act.tilt = (narrow ? .16 : .46) * swing;
      var far = U * act.k, cos = Math.cos(act.tilt), sin = Math.sin(act.tilt);
      if (narrow) {
        at = mix(mix(ih + far * 1.7, -far * 1.7, a), ih + far * 1.7, b);
        act.x = W / 2; act.y = eye[1] + (scrollY + at - eye[1]) / act.k; act.yaw = at / far;
        if (act.e) act.run = { y: act.y, h: 400, at: 11, live: true };
        act.line = [W / 2, scrollY + at, -sin, cos];
      } else {
        at = mix(mix(mix(midX, -far * 1.1, a), W + far * 1.2, b), midX, c);
        act.x = eye[0] + (at - eye[0]) / act.k; act.y = eye[1] + (mid - eye[1]) / act.k; act.yaw = (at - midX) / far * .9;
        act.line = [at, mid, cos, sin];
      }
      act.show = [p < .4 ? 0 : 2, p < .79 ? 1 : 2, far * .3 * Math.min(1, Math.abs(swing)), far * .8];
    }

    /* ------------------------------------------------ How every bone stands, this instant */
    var clock = 0, time = 0, born = 0, mouse = { cx: 0, cy: 0, x: 0, y: 0, on: 0, to: 0 }, lean = { x: 0, y: 0 }, held = -1, grab = 0, burst = 0;
    var twist = new Float32Array(N), vtwist = new Float32Array(N), slide = new Float32Array(N), vslide = new Float32Array(N), tip = new Float32Array(N), turnBy = new Float32Array(N), flash = new Float32Array(N), glow = new Float32Array(N);
    function ease(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }
    function back(u) { u = Math.max(0, Math.min(1, u)); var c = 1.5, v = u - 1; return 1 + (c + 1) * v * v * v + c * v * v; }
    function travel() {                                                            // how far the page has carried us along the spine
      var most = Math.max(1, docH - innerHeight), f = Math.max(0, Math.min(1, scrollY / most)), first = -.15 * U, last = length + 2.75 * U - innerHeight;
      return first + (last - first) * f;
    }
    function bend(s, o) {                                                          // the line through the cord at s units along: x y z, then its direction
      if (!narrow) {
        var y = s * U - travel(), a = y / innerHeight, t = scrollY * .0007;
        o[0] = midX + U * .15 * Math.sin(a * 2.7 + t + .4); o[1] = scrollY + y; o[2] = U * (-.25 + .42 * Math.sin(a * 3.1 + t * 1.3 + 2.2));
        o[3] = U * .15 * 2.7 / innerHeight * Math.cos(a * 2.7 + t + .4); o[4] = 1; o[5] = U * .42 * 3.1 / innerHeight * Math.cos(a * 3.1 + t * 1.3 + 2.2);
      } else {
        var r = o.run, go = (r.y - scrollY - innerHeight * .5) / innerHeight, x = (s - r.at + go * 1.7) * U, b2 = x / W;
        o[0] = W / 2 + x; o[1] = r.y + U * .16 * Math.sin(b2 * 4 + r.at); o[2] = -U * .35 + U * .3 * Math.cos(b2 * 5 + r.at);
        o[3] = 1; o[4] = U * .16 * 4 / W * Math.cos(b2 * 4 + r.at); o[5] = -U * .3 * 5 / W * Math.sin(b2 * 5 + r.at);
      }
      if (act.e && (!narrow || o.run.live)) {
        var dx = o[0] - (narrow ? act.x : midX), dy = o[1] - (narrow ? act.y : scrollY + innerHeight / 2), cos = Math.cos(act.tilt), sin = Math.sin(act.tilt), vx = o[3], vy = o[4];
        o[0] = act.x + dx * cos - dy * sin; o[1] = act.y + dx * sin + dy * cos; o[2] += act.z; o[3] = vx * cos - vy * sin; o[4] = vx * sin + vy * cos;
      }
      return o;
    }
    var posed = [], o6 = [0, 0, 0, 0, 0, 0];
    function pose(top) {
      posed.length = 0;
      (narrow ? runs.concat(act.run || []) : [null]).forEach(function (run, r) {
        if (run && (run.y + run.h < top - 60 || run.y - run.h > top + H + 60)) return;
        o6.run = run;
        for (var i = 0; i < N; i++) {
          var o = bend(along[i] + slide[i], o6), far = BACK[i] === 'base' ? 2.9 : 1.5;
          if (narrow ? o[0] < -U * far || o[0] > W + U * 1.5 : o[1] < top - U * far || o[1] > top + H + U * 1.5) continue;
          var k = narrow ? o[0] / W * 6 : (o[1] - scrollY) / U, t = born > 8 ? 1 : (born - .15 - Math.max(0, k) * .11) / 1.15, g = back(t), s = SIZE[i] * U * Math.max(0, Math.min(1, t * 2.2));
          if (s <= 0) continue;
          // y of the bone runs along the line; yaw is everything that turns it on the cord
          var l = Math.hypot(o[3], o[4], o[5]), yx = o[3] / l, yy = o[4] / l, yz = o[5] / l;
          var yaw = (narrow ? 4.7 : 5.25) + i * .15 + (narrow ? (run.y - scrollY) * .0016 : 3.5 * Math.min(1, scrollY / Math.max(1, docH - innerHeight))) + twist[i] + turnBy[i] + (!run || run.live ? act.yaw : 0) + .16 * Math.sin(time * .33 + i * .22) + (1 - g) * 3.4;
          var zx = narrow ? 0 : 0, rx, ry, rz, q;
          // a frame around that direction: z leans at the viewer, x completes it
          zx = -yx * yz; var zy = -yy * yz, zz = 1 - yz * yz; q = Math.hypot(zx, zy, zz); zx /= q; zy /= q; zz /= q;
          rx = yy * zz - yz * zy; ry = yz * zx - yx * zz; rz = yx * zy - yy * zx;
          var c = Math.cos(yaw), n = Math.sin(yaw), tc = Math.cos(tip[i]), tn = Math.sin(tip[i]);
          var Xx = rx * c - zx * n, Xy = ry * c - zy * n, Xz = rz * c - zz * n, Zx = rx * n + zx * c, Zy = ry * n + zy * c, Zz = rz * n + zz * c;
          var Yx = yx * tc + Zx * tn, Yy = yy * tc + Zy * tn, Yz = yz * tc + Zz * tn; Zx = Zx * tc - yx * tn; Zy = Zy * tc - yy * tn; Zz = Zz * tc - yz * tn;
          var p = { i: i, kind: BACK[i], m: new Float32Array([Xx * s, Xy * s, Xz * s, Yx * s, Yy * s, Yz * s, Zx * s, Zy * s, Zz * s]), s: s,
            c: [o[0] + (1 - g) * U * (i % 2 ? 2.6 : narrow ? -2.6 : -.5), o[1] + (1 - g) * U * .6, o[2] + (1 - g) * 620], wall: -U * 1.15 + (!run || run.live ? act.z : 0), fade: narrow ? run.y + run.h * .62 : 1e7 };
          posed.push(p);
        }
      });
    }

    /* ------------------------------------------------ Colors */
    var WARM = ['#FF6A6A', '#FF5E86', '#FF5FB0', '#E05CF0', '#A55BFF', '#6E63FF', '#4C86FF', '#5A78FF', '#9A5CFF', '#EE5ACF', '#FF5E92', '#FF6E5E'];
    var COOL = ['#FFA071', '#FF8C9A', '#C76BFF', '#8B6BFF', '#FF6FC0', '#3FB4FF', '#8F6BFF', '#39C6F4', '#FF70B8', '#8C66FF', '#FFA06B', '#FF5FA8'];
    var STOCK = ['#1FD6B8', '#FF8A5C', '#5C9DFF', '#FFC93F', '#FF6396', '#9D80FF', '#38D8F6', '#FF6B60', '#5581FF', '#A9E54C', '#E36FF4', '#33DFA2'].map(lin);
    var warm = WARM.map(lin), cool = COOL.map(lin), night = false, dye = 0, dyed = [1, 1, 1], picked = -1, moves = null, heart = { dir: 1, pace: 1 };
    function blend(list, t) { t = Math.max(0, Math.min(list.length - 1.001, t)); var k = Math.floor(t), f = t - k; return [0, 1, 2].map(function (d) { var c = list[k][d] + (list[k + 1][d] - list[k][d]) * f; return c + (dyed[d] - c) * dye * .92; }); }
    function tone(i) { return [blend(warm, i / (N - 1) * 11), blend(cool, i / (N - 1) * 11)]; }
    var beats = [0, 4, 8, 12, 16, 20].map(function (x) { return { x: x }; });

    /* ------------------------------------------------ Drawing */
    var eye = [0, 0, 0], win = [0, 0, 0, 0], sunL = (function (v) { var l = Math.hypot(v[0], v[1], v[2]); return v.map(function (c) { return c / l; }); })([-.42, -.62, 1]), sun = new Float32Array(16), zoneHue = [0, 0, 0];
    function aim() {                                                               // an orthographic view from the light that covers the window
      var f = sunL, r = [f[2], 0, -f[0]], l = Math.hypot(r[0], r[2]); r = [r[0] / l, 0, r[2] / l];
      var u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]], c = [W / 2, win[1] + H / 2, 0], hx = W / 2 * Math.abs(r[0]) + 240, hy = H / 2 * Math.abs(u[1]) + W / 2 * Math.abs(u[0]) + 240, hz = 1500;
      function row(k, v, h, sgn) { for (var i = 0; i < 3; i++) sun[i * 4 + k] = sgn * v[i] / h; sun[12 + k] = -sgn * (v[0] * c[0] + v[1] * c[1] + v[2] * c[2]) / h; }
      row(0, r, hx, 1); row(1, u, hy, 1); row(2, f, hz, -1); sun[15] = 1;
    }
    function bind(unit, tex, loc) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); if (loc) gl.uniform1i(loc, unit); }
    function use(name, pass) {
      var p = P[name], u = p.u;
      gl.useProgram(p.p);
      if (u.uEye) gl.uniform3fv(u.uEye, eye);
      if (u.uWin) gl.uniform4fv(u.uWin, win);
      if (u.uL) gl.uniform3fv(u.uL, sunL);
      if (u.uSun) gl.uniformMatrix4fv(u.uSun, false, sun);
      if (u.uPass) gl.uniform1i(u.uPass, pass);
      if (u.uNight) gl.uniform1f(u.uNight, night ? 1 : 0);
      if (u.uRes) gl.uniform2f(u.uRes, cv.width, cv.height);
      if (u.uDepth) bind(1, pass === 1 ? null : depthTex, u.uDepth);
      return u;
    }
    var ray = false, scan = 0;                                                     // the X-ray: wanted or not, and how far down the window it has got
    function drawBones(kind, pass) {                                               // kind: 0 the front of the glass, 1 its back as data, 2 cores, 3 its back as light, 4 X-ray, 5 X-ray of the cores, 6 the mesh
      if (ready < 4 || !posed.length || !pass && (kind > 3 ? !scan : scan === 1)) return;
      var u = use('bone', pass || 0);
      gl.uniform1i(u.uKind, Math.min(kind, 4)); gl.uniform1f(u.uWire, kind === 6 ? 1 : 0); gl.uniform1f(u.uUnit, U * act.k);
      gl.uniform1f(u.uScan, scan ? scan === 1 ? 1e7 : scrollY - 60 + (innerHeight + 120) * ease(scan) : -1e7); gl.uniform1f(u.uTime, time);
      gl.uniform3fv(u.uZone, zoneHue);
      gl.uniform4f(u.uSpin, Math.cos(lean.x * .42), Math.sin(lean.x * .42), Math.cos(lean.y * .3), Math.sin(lean.y * .3));
      if (kind === 1 && backs) gl.uniform2f(u.uRes, backs.w, backs.h);
      bind(0, kind === 0 ? still.tex : null, u.uScene); bind(2, kind === 0 && backs ? backs.tex : null, u.uBack);
      posed.forEach(function (p) {
        var b = bones[p.kind], m = kind === 2 || kind === 5 ? b.core : b.shell;
        if (!m) return;
        var t = tone(p.i);
        gl.uniformMatrix3fv(u.uM, false, p.m); gl.uniform3fv(u.uC, p.c);
        gl.uniform3fv(u.uCoreA, t[0]); gl.uniform3fv(u.uCoreB, t[1]);
        gl.uniform1f(u.uGlow, glow[p.i]); gl.uniform1f(u.uLone, p.i === N - 1 ? 1 : 0); gl.uniform1f(u.uDim, 1);
        gl.uniform1f(u.uWall, p.wall); gl.uniform1f(u.uFade, p.fade);
        gl.bindVertexArray(m.vao); gl.drawElements(kind === 6 ? gl.LINES : gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
      });
    }
    var path = new Float32Array(RINGS * 4);
    function drawCord() {
      if (ready < 4 || born < .2) return;
      var u = use('cord', 0), t = tone(N / 2);
      gl.uniform1f(u.uThick, U * .052 * ease((born - .2) / .8));
      beats.forEach(function (b, k) { gl.uniform4f(BEAT[k], b.x, .62, 1, 0); });
      (narrow ? runs.concat(act.run || []) : [null]).forEach(function (run) {
        if (run && (run.y + run.h < win[1] || run.y - run.h > win[1] + H)) return;
        o6.run = run;
        var a, z, go = run ? (run.y - scrollY - innerHeight * .5) / innerHeight : 0;
        if (run) { a = run.at - go * 1.7 - W / 2 / U - .4; z = a + W / U + .8; } else { a = (travel() - OVER - 60) / U; z = a + (H + 120) / U; }
        a = Math.max(a, -.35); z = Math.min(z, along[N - 1] + .2);
        if (z <= a) return;
        for (var j = 0; j < RINGS; j++) { var s = a + (z - a) * j / (RINGS - 1), o = bend(s, o6); path[j * 4] = o[0]; path[j * 4 + 1] = o[1]; path[j * 4 + 2] = o[2]; path[j * 4 + 3] = place(s); }
        bind(0, pathTex, u.uPath); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RINGS, 1, gl.RGBA, gl.FLOAT, path);
        var c = tone(place((a + z) / 2)); gl.uniform3fv(u.uCoreA, c[0]); gl.uniform3fv(u.uCoreB, c[1]);
        gl.bindVertexArray(vaoCord); gl.drawElements(gl.TRIANGLES, (RINGS - 1) * SIDES * 6, gl.UNSIGNED_SHORT, 0);
      });
    }
    function place(s) { for (var i = 1; i < N; i++) if (s < along[i]) return i - 1 + (s - along[i - 1]) / (along[i] - along[i - 1]); return N - 1; }     // units along, to bone number
    var BEAT = [];
    function drawDust(front) {
      if (level > 2) return;
      var u = use('dust', 0), mid = place((travel() + innerHeight / 2) / U), t = tone(narrow ? 6 : mid), n = phone ? 2200 : narrow ? 4200 : level ? 9000 : 24000;
      gl.uniform1f(u.uTime, time); gl.uniform1f(u.uUnit, U); gl.uniform1f(u.uPx, dpr); gl.uniform1f(u.uEdge, narrow ? edge : mix(edge, -400, act.e)); gl.uniform1f(u.uTravel, narrow ? scrollY : travel());
      gl.uniform1f(u.uFront, front ? 1 : 0); gl.uniform1f(u.uBurst, burst); gl.uniform3f(u.uBox, act.e && !narrow ? act.x : midX, narrow ? 0 : win[1], H); gl.uniform1i(u.uMode, narrow ? 1 : 0);
      gl.uniform3f(u.uMouse, mouse.x, mouse.y, mouse.on); gl.uniform3fv(u.uCoreA, t[0]); gl.uniform3fv(u.uCoreB, t[1]);
      if (narrow && u.uSlots) { var s = new Float32Array(28); runs.forEach(function (r, k) { if (k < 7) { s[k * 4] = r.y; s[k * 4 + 1] = r.h; } }); gl.uniform4fv(u.uSlots, s); }
      gl.bindVertexArray(null); gl.drawArrays(gl.POINTS, 0, n);
    }
    function drawType(pass) {
      var u = use('type', pass);
      gl.uniform3fv(u.uBody, night ? lin('#F4F6FB') : lin('#073B37')); gl.uniform3fv(u.uSide, night ? lin('#6C7BA8') : lin('#0B6A60'));
      gl.uniform1f(u.uGloss, night ? .07 : .11); gl.uniform1f(u.uSheen, W * .5 - base1 * .55);
      gl.uniform1f(u.uWall, -.5 * em); gl.uniform1f(u.uFade, base1 + em * 1.5);
      gl.bindVertexArray(vaoType);
      letters.forEach(function (l) {
        if (l.grow <= 0) return;
        var a = l.rx, b = l.ry + l.spin, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), s = shapes[l.ch];
        turnM.set([cb, sa * sb, -ca * sb, 0, ca, sa, sb, -sa * cb, ca * cb]);
        gl.uniformMatrix3fv(u.uTurn, false, turnM);
        gl.uniform3f(u.uPivot, s.wide / 2, l.hinge ? 0 : -.28, -DEPTH / 2);
        gl.uniform4f(u.uAt, l.x, l.y, l.z * em, em);
        gl.drawArrays(gl.TRIANGLES, s.first, s.count);
      });
    }
    var turnM = new Float32Array(9);
    function quad() { gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    function resolve(to) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, scene.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fb); gl.blitFramebuffer(0, 0, scene.w, scene.h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }

    function paint() {
      if (!pieces || !fills.length || gl.isContextLost()) return;
      var top = Math.max(0, Math.min(scrollY - OVER, docH - H));
      cv.style.transform = 'translateY(' + top + 'px)';
      win = [0, top, W, H];
      eye = [W / 2 + lean.x * W * .16, scrollY + innerHeight * .5 + lean.y * innerHeight * .12, D];
      if (!BEAT.length) beats.forEach(function (b, k) { BEAT.push(gl.getUniformLocation(P.cord.p, 'uBeat[' + k + ']')); });
      aim(); sweep(); pose(top);
      var name = nameEnd > top && nameTop < top + H, u;
      var f = 0, at = scrollY + innerHeight * .5; seams.forEach(function (y, k) { f += ease((at - y) / (innerHeight * .5) + .5); });
      var z0 = raw(fills[Math.floor(Math.min(f, 6))]), z1 = raw(fills[Math.min(6, Math.floor(f) + 1)]); zoneHue = z0.map(function (c, k) { return Math.pow(c + (z1[k] - c) * (f % 1), 2.2); });

      gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, depthBuf); gl.viewport(0, 0, SUN, SUN); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      if (name) { drawType(1); drawBones(0, 1); }
      gl.disable(gl.POLYGON_OFFSET_FILL);

      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, castA.fb); gl.viewport(0, 0, castA.w, castA.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      drawBones(0, 2); if (name) drawType(2);
      u = use('blur', 0); gl.uniform2f(u.uRes, castA.w, castA.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, castB.fb); bind(0, castA.tex, u.uCast); gl.uniform2f(u.uStep, 1 / castA.w, 0); quad();
      gl.bindFramebuffer(gl.FRAMEBUFFER, castA.fb); bind(0, castB.tex, u.uCast); gl.uniform2f(u.uStep, 0, 1 / castA.h); quad();
      gl.enable(gl.DEPTH_TEST);

      gl.enable(gl.CULL_FACE);
      if (backs) {                                                                 // which way the far side of the glass faces, and how far off it is
        gl.bindFramebuffer(gl.FRAMEBUFFER, backs.fb); gl.viewport(0, 0, backs.w, backs.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.cullFace(NEAR); drawBones(1);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fb); gl.viewport(0, 0, scene.w, scene.h); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.cullFace(FAR); drawBones(2);
      gl.disable(gl.CULL_FACE);
      if (name) drawType(0);
      drawCord();
      u = use('sky', 0); gl.uniform3fv(u.uFill, flat(fills.map(raw))); gl.uniform1fv(u.uSeam, new Float32Array(seams));
      gl.uniform1f(u.uTime, clock); gl.uniform1f(u.uAmp, phone ? 8 : 16); bind(0, castA.tex, u.uCast); bind(3, words2, u.uWords);
      if (set && set.top < top + H && set.top + set.run + set.h > top) {
        gl.uniform4fv(u.uLine, act.line); gl.uniform4fv(u.uShow, act.show); gl.uniform3fv(u.uInk, raw(night ? '#F4F6FB' : '#0E1B20'));
        gl.uniform2f(u.uBox, Math.max(set.top, Math.min(set.top + set.run, scrollY)), set.h);
      } else gl.uniform4f(u.uShow, 0, 0, 0, 0);
      quad();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      drawDust(false);
      gl.enable(gl.CULL_FACE); gl.cullFace(NEAR); drawBones(3);
      gl.disable(gl.BLEND); gl.depthMask(true);
      resolve(still); bind(0, still.tex); gl.generateMipmap(gl.TEXTURE_2D);

      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fb); gl.viewport(0, 0, scene.w, scene.h);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.colorMask(false, false, false, false); gl.disable(gl.CULL_FACE); if (name) drawType(0); gl.colorMask(true, true, true, true);
      gl.enable(gl.CULL_FACE); gl.cullFace(FAR); drawBones(0); gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND); gl.depthMask(false);
      if (scan) { gl.disable(gl.DEPTH_TEST); drawBones(4); drawBones(5); drawBones(6); gl.enable(gl.DEPTH_TEST); }
      drawDust(true); gl.disable(gl.BLEND); gl.depthMask(true);
      resolve(sharp);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.DEPTH_TEST);
      u = use('copy', 0); bind(0, sharp.tex, u.uCast); quad();
    }
    var NEAR = gl.BACK, FAR = gl.FRONT;

    /* ------------------------------------------------ Time */
    var last = 0, raf = 0, spent = 0, frames = 0, trial = 0, from = 0, was = 0, limit = 0, lastScroll = scrollY, paused = false, intro = scrollY > 300 ? 99 : 0;
    try { paused = localStorage.getItem('motion') === 'paused'; } catch (e) {}
    function running() { return !motionQ.matches && !paused && !document.hidden; }

    // A machine that can't keep up gets a softer picture, and in the end a still one. But a browser
    // saving battery holds every page to 30 frames a second, and a softer picture does nothing for
    // that. So each step down is a trial: if it doesn't help, the sharp picture comes back.
    function judge(ms) {
      if (trial) {
        if (ms < was * .85) trial = 0;
        else if (trial === 1 && level < 3) { trial = 2; level++; layout(); }
        else { trial = 0; limit = ms; level = from; layout(); }
      } else if (ms > 22 && ms > limit * 1.2) {
        if (level < 3) { from = level; was = ms; trial = 1; level++; layout(); }
        else if (ms > 45) { paused = true; label(); }
      }
    }

    var awake = performance.now() + 7000;                                          // left alone, it draws every other frame and saves the battery
    function stir() { awake = performance.now() + 3500; }
    function frame(now) {
      raf = 0;
      if (running() && now > awake && now - last < 30) { raf = requestAnimationFrame(frame); return; }
      var gap = last ? now - last : 16, dt = Math.min(gap, 50) / 1000, go = running();
      last = now;
      if (go) {
        time += dt; clock += dt; intro += dt; if (ready === 4) born += dt;
        mouse.x += (mouse.cx - mouse.x) * .2; mouse.y += (mouse.cy + scrollY - mouse.y) * .2; mouse.on += (mouse.to - mouse.on) * .1;
        var tx = mouse.to ? mouse.cx / innerWidth * 2 - 1 : Math.sin(time * .31) * .35, ty = mouse.to ? mouse.cy / innerHeight * 2 - 1 : Math.sin(time * .23) * .3;
        lean.x += (tx - lean.x) * .045; lean.y += (ty - lean.y) * .045;
        if (gap < 250 && born > 1.6 && now < awake) { spent += gap; if (++frames === (trial ? 20 : 45)) { judge(spent / frames); spent = frames = 0; } }
      } else { intro = 99; born = 99; }
      if (scrollY > 300) intro = 99;
      step(dt, go);
      lastScroll = scrollY;
      paint();
      if (running()) raf = requestAnimationFrame(frame);
    }
    var calling, here = -1, runner = { x: 0, way: 1, left: 0, v: 13, spin: 0 };
    function step(dt, go) {
      letters.forEach(function (l, k) {
        var t = (intro - .1 - k * .045) / .95, h = Math.min(dt, .033);
        l.hinge = t < 1; l.grow = intro > 6 ? 1 : t;
        if (t < 1) { l.rx = -1.75 * (1 - back(t)); l.ry = 0; l.z = 0; l.spin = 0; return; }
        var dx = mouse.x - l.cx, dy = mouse.y - l.cy, f = go ? ease(1 - Math.hypot(dx, dy) / (em * 1.1)) * mouse.on : 0;
        var gx = -dy / em * .75 * f + .02 * Math.sin(time * .7 + k * .6), gy = dx / em * .75 * f + .035 * Math.sin(time * .5 + k * .45), gz = -.16 * f;
        if (!go) { l.rx = l.ry = l.z = l.spin = 0; return; }
        l.vx += ((gx - l.rx) * 130 - l.vx * 13) * h; l.vy += ((gy - l.ry) * 130 - l.vy * 13) * h; l.vz += ((gz - l.z) * 130 - l.vz * 13) * h;
        l.rx += l.vx * h; l.ry += l.vy * h; l.z += l.vz * h;
        l.spin += (0 - l.spin) * Math.min(1, dt * 4.2);
        if (Math.abs(l.spin) < .002) l.spin = 0;
      });
      if (set) { var due = (scrollY - set.top) / set.run; act.p += (due - act.p) * (go && due > -.5 && due < 1.4 ? Math.min(1, dt * 8) : 1); }
      scan = go ? Math.max(0, Math.min(1, scan + (ray ? 1 : -1) * dt / 1.5)) : ray ? 1 : 0;
      var i, want = picked >= 0 ? 1 : 0;
      if (picked >= 0) dyed = STOCK[picked];
      dye += (want - dye) * (go ? Math.min(1, dt * 5) : 1);
      var m = moves && picked >= 0 ? moves[picked] : null;                         // impulses climb for a higher open and fall for a lower one
      heart.dir += ((m ? m > 0 ? -1 : 1 : 1) - heart.dir) * Math.min(1, dt * 4); heart.pace += ((m ? 1.2 + Math.min(Math.abs(m), 4) * .5 : .8) - heart.pace) * Math.min(1, dt * 3);
      if (!go) { twist.fill(0); slide.fill(0); tip.fill(0); turnBy.fill(0); flash.fill(0); burst = 0; }
      else {
        // Bones are joined by springs, so a twist or a knock at one travels through the rest.
        var kick = Math.max(-60, Math.min(60, scrollY - lastScroll)), h2 = dt / 3, n, f;
        for (n = 0; n < 3; n++) {
          for (i = 0; i < N; i++) {
            var up = i ? i - 1 : 0, dn = i < N - 1 ? i + 1 : i, rest = Math.round(twist[i] / TAU) * TAU;
            vtwist[i] += (260 * (twist[up] + twist[dn] - 2 * twist[i]) + 5 * (rest - twist[i]) - 2.1 * vtwist[i]) * h2;
            vslide[i] += (420 * (slide[up] + slide[dn] - 2 * slide[i]) - 46 * slide[i] - 5 * vslide[i]) * h2;
          }
          if (held >= 0) { vtwist[held] += (900 * (grab - twist[held]) - 40 * vtwist[held]) * h2; }
          for (i = 0; i < N; i++) { twist[i] += vtwist[i] * h2; slide[i] += vslide[i] * h2; }
        }
        for (i = 0; i < N; i++) { vtwist[i] += kick * .0042 * Math.sin(i * .7 + time); vslide[i] += kick * .0011 * Math.sin(i * 1.9); flash[i] *= Math.exp(-dt * 3.2); }
        burst *= Math.exp(-dt * 2.6);
        posed.forEach(function (p) {                                               // the nearest bones look round at the pointer
          var dx = (mouse.x - p.c[0]) / U, dy = (mouse.y - p.c[1]) / U; f = ease(1 - Math.hypot(dx, dy) / 2.1) * mouse.on;
          turnBy[p.i] += (dx * .75 * f - turnBy[p.i]) * Math.min(1, dt * 6); tip[p.i] += (dy * .42 * f - tip[p.i]) * Math.min(1, dt * 6);
        });
      }
      // Arriving at a new section sends a light through the bones in view, the way you came.
      var zone = 0; seams.forEach(function (y, k) { if (scrollY + innerHeight * .45 > y) zone = k + 1; });
      if (zone !== here) { if (here >= 0 && go && posed.length) { runner.way = zone > here ? 1 : -1; runner.x = (runner.way > 0 ? posed[0].i : posed[posed.length - 1].i) - runner.way * 2; runner.left = posed.length + 5; runner.v = 13; runner.spin = 0; } here = zone; }
      if (runner.left > 0) {
        runner.x += runner.way * dt * runner.v; runner.left -= dt * runner.v;
        var near = Math.round(runner.x); if (near >= 0 && near < N) { vtwist[near] += runner.spin * dt; vslide[near] -= runner.spin * dt * .12; }
      }
      beats.forEach(function (b) { b.x += dt * heart.dir * heart.pace * 2.6; if (b.x > N + 3) b.x -= 24; if (b.x < -3) b.x += 24; });
      for (i = 0; i < N; i++) { var g = flash[i]; beats.forEach(function (b) { var d = (i - b.x) / .75; g += .55 * Math.exp(-d * d); }); if (runner.left > 0) { var r = (i - runner.x) / .9; g += 1.1 * Math.exp(-r * r); } glow[i] = Math.min(1.6, g) + (born < 8 ? Math.exp(-Math.pow((born - 1.1 - i * .09) / .22, 2)) : 0); }
    }
    function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

    function ink() {
      night = doc.getAttribute('data-theme') === 'dark';
      survey(); colors();
      layout(); paint(); wake();
    }
    function relay() { layout(); match(); paint(); wake(); }
    function cheer() {                                                             // someone liked the site: a light climbs from the tail and every bone jumps
      if (!running()) return;
      runner.x = N; runner.way = -1; runner.v = 11; runner.left = N + 4; runner.spin = 62; burst = 1; stir(); wake();
    }
    function label() { swapText(calm, paused ? 'Play the animation' : 'Pause the animation'); }
    function toggle() {
      paused = !paused;
      if (!paused) level = Math.min(level, 2);
      try { localStorage.setItem('motion', paused ? 'paused' : 'playing'); } catch (e) {}
      label(); wake();
    }

    /* ------------------------------------------------ Hands on */
    addEventListener('scroll', function () { match(); stir(); wake(); }, { passive: true });
    addEventListener('resize', relay);
    if ('ResizeObserver' in window) new ResizeObserver(relay).observe(main);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(relay);
    document.addEventListener('visibilitychange', wake);
    motionQ.addEventListener('change', wake);
    calm.addEventListener('click', toggle);
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); doc.classList.remove('gl'); });
    cv.addEventListener('webglcontextrestored', function () { BEAT.length = 0; setup(); doc.classList.add('gl'); relay(); });

    addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      stir();
      mouse.cx = e.clientX; mouse.cy = e.clientY;
      if (mouse.on < .02) { mouse.x = mouse.cx; mouse.y = mouse.cy + scrollY; }
      mouse.to = 1;
    }, { passive: true });
    doc.addEventListener('pointerleave', function () { mouse.to = 0; });
    addEventListener('pointerdown', function (e) {                                 // knock a letter and it spins
      stir();
      if (!running() || e.target.closest('a,button,input,dialog,.grip,.form')) return;
      var x = e.clientX, y = e.clientY + scrollY;
      letters.forEach(function (l) { if (Math.abs(x - l.cx) < l.w / 2 && Math.abs(y - l.cy) < em * .42) l.spin -= TAU; });
    }, { passive: true });

    [grip].concat(slots).forEach(function (area) {                                 // take hold of a bone and turn it, or knock it
      if (!area) return;
      var from = null;
      area.addEventListener('pointerdown', function (e) {
        if (!running() || e.button || !posed.length) return;
        var y = e.clientY + scrollY, best = 1e9, hit = -1;
        posed.forEach(function (p) { var d = Math.hypot(p.c[0] - e.clientX, p.c[1] - y); if (d < best) { best = d; hit = p.i; } });
        if (best > U * 2.2) return;
        from = { x: e.clientX, y: e.clientY, far: 0 }; held = hit; grab = twist[hit];
        area.setPointerCapture(e.pointerId);
      });
      area.addEventListener('pointermove', function (e) {
        if (!from) return;
        var d = narrow ? -(e.clientY - from.y) * (e.pointerType === 'touch' ? 0 : 1) + (e.clientX - from.x) * (e.pointerType === 'touch' ? 1 : 0) : e.clientX - from.x;
        grab += d / U * 1.25; from.far += Math.abs(e.clientX - from.x) + Math.abs(e.clientY - from.y); from.x = e.clientX; from.y = e.clientY;
      });
      function let_go() {
        if (!from) return;
        if (from.far < 6) for (var i = 0, h = held; i < N; i++) { var d = i - h, f = Math.exp(-Math.abs(d) * .55); vslide[i] += (d < 0 ? -1 : d > 0 ? 1 : 0) * f * 5.5; vtwist[i] += f * 15; flash[i] += 1.3 * Math.exp(-Math.abs(d) * .8); burst = 1; }
        held = -1; from = null;
      }
      area.addEventListener('pointerup', let_go);
      area.addEventListener('pointercancel', let_go);
    });

    Array.prototype.forEach.call(document.querySelectorAll('.cells > div'), function (cell, i) {
      cell.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') { picked = i; wake(); } });
      cell.addEventListener('pointerleave', function () { picked = -1; wake(); });
    });

    try { setup(); } catch (e) { gl = null; if (window.console) console.warn(e.message); return plain(); }
    survey(); match(); ink();
    if (paused) calm.textContent = 'Play the animation';
    

    return {
      ink: ink,
      toggle: toggle,
      cheer: cheer,
      call: function (k, gap, right) {                                             // the game: light climbs for a higher open and falls for a lower one, and a wrong call jolts the bones
        if (!running() || !posed.length) return;
        var a = posed[0].i, z = posed[posed.length - 1].i;
        picked = k; clearTimeout(calling); calling = setTimeout(function () { picked = -1; }, 1300);
        runner.way = gap > 0 ? -1 : 1; runner.x = gap > 0 ? z + 2 : a - 2; runner.left = z - a + 5; runner.v = 13; runner.spin = right ? 40 : 0;
        if (right) burst = .8; else posed.forEach(function (p, n) { vslide[p.i] += n % 2 ? 5 : -5; vtwist[p.i] += n % 2 ? 6 : -6; });
        stir(); wake();
      },
      xray: function () { ray = !ray; stir(); wake(); return ray; },
      made: function () {                                                          // measured here, on this device
        if (ready < 4 || !took) return null;
        return { triangles: BACK.reduce(function (n, k) { return n + (bones[k].shell.n + (bones[k].core ? bones[k].core.n : 0)) / 3; }, 0), ms: took };
      },
      measure: function (list) { moves = tick.map(function (t) { return typeof list[t] === 'number' ? list[t] : 0; }); wake(); }
    };
  })();

  /* Link letters get a twin below them to roll up on hover. */
  document.querySelectorAll('.roll').forEach(function (a) {
    var text = a.textContent, n = 0;
    a.setAttribute('aria-label', text);
    a.textContent = '';
    text.split(' ').forEach(function (word, k) {
      if (k) a.appendChild(document.createTextNode(' '));
      var w = document.createElement('span');
      w.className = 'w';
      w.setAttribute('aria-hidden', 'true');
      word.split('').forEach(function (c) {
        var i = document.createElement('i'), b = document.createElement('b');
        i.style.setProperty('--i', n++);
        b.setAttribute('data-c', c);
        b.textContent = c;
        i.appendChild(b);
        w.appendChild(i);
      });
      a.appendChild(w);
    });
  });

  /* --------------------------------------------------------- Copy email */
  function copyMail(btn) {
    return copyText(MAIL).then(function () {
      if (!btn) { toast('Copied ' + MAIL); return; }
      clearTimeout(btn.timer);
      btn.classList.add('done');
      swapText(btn.querySelector('.txt'), 'Email copied');
      btn.timer = setTimeout(function () {
        btn.classList.remove('done');
        swapText(btn.querySelector('.txt'), 'Copy email');
      }, 2200);
    }).catch(function () { location.href = 'mailto:' + MAIL; });
  }
  document.querySelectorAll('.copy-mail').forEach(function (b) { b.addEventListener('click', function () { copyMail(b); }); });

  document.querySelectorAll('.hash[data-copy]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      history.replaceState(null, '', a.getAttribute('href'));
      copyText(location.href)
        .then(function () { toast('Copied the link to this section'); })
        .catch(function () { toast('The link is in your address bar'); });
    });
  });

  /* --------------------------------------------------------- Theme: dark, light, or match the system */
  var theme = $('theme'), themeBtn = $('themeBtn');
  var choices = Array.prototype.slice.call(theme.querySelectorAll('[data-theme-to]'));
  var sysDark = matchMedia('(prefers-color-scheme: dark)');
  function pref() { return doc.getAttribute('data-theme-pref') || 'dark'; }
  function resolve(p) { return p === 'auto' ? (sysDark.matches ? 'dark' : 'light') : p; }
  function labelSwitch() {
    var p = pref();
    themeBtn.setAttribute('aria-label', 'Theme: ' + (p === 'auto' ? 'match system' : p) + '. Change theme');
    choices.forEach(function (c) { c.setAttribute('aria-checked', c.getAttribute('data-theme-to') === p); });
  }
  function setTheme(p) {
    var commit = function () {
      doc.setAttribute('data-theme-pref', p);
      doc.setAttribute('data-theme', resolve(p));
      try { localStorage.setItem('look', p); } catch (e) {}
      labelSwitch();
      spine.ink();
    };
    if (resolve(p) === doc.getAttribute('data-theme') || motionQ.matches || !document.startViewTransition) { commit(); return; }
    var r = themeBtn.getBoundingClientRect();
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    var far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(commit).ready.then(function () {
      doc.animate(
        { clipPath: ['circle(0 at ' + x + 'px ' + y + 'px)', 'circle(' + far + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 480, easing: 'cubic-bezier(.3,.8,.3,1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(function () {});
  }
  labelSwitch();

  function openTheme(on, refocus) {
    theme.classList.toggle('open', on);
    themeBtn.setAttribute('aria-expanded', on);
    if (on) (choices.filter(function (c) { return c.getAttribute('aria-checked') === 'true'; })[0] || choices[0]).focus({ preventScroll: true });
    else if (refocus) themeBtn.focus({ preventScroll: true });
  }
  themeBtn.addEventListener('click', function () { openTheme(true); });
  choices.forEach(function (c, i) {
    c.addEventListener('click', function () {
      setTheme(c.getAttribute('data-theme-to'));
      // Long enough to see the check land on the new choice.
      setTimeout(function () { openTheme(false, true); }, still() ? 0 : 420);
    });
    c.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (d) { e.preventDefault(); choices[(i + d + choices.length) % choices.length].focus(); }
      else if (e.key === 'Tab') openTheme(false);
    });
  });
  sysDark.addEventListener('change', function () {
    if (pref() === 'auto') { doc.setAttribute('data-theme', resolve('auto')); spine.ink(); }
  });

  /* --------------------------------------------------------- Which section you're in */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.bar nav a'));
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        navLinks.forEach(function (a) {
          if (a.getAttribute('href') !== '#' + e.target.id) return;
          if (e.isIntersecting) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-40% 0px -59% 0px' });
    document.querySelectorAll('section[id]').forEach(function (s) { spy.observe(s); });
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function flipRay() {
    var on = spine.xray(), b = $('xray');
    if (b) swapText(b.querySelector('.txt'), on ? 'Turn off the X-ray' : 'Turn on the X-ray');
  }

  /* Startups page: opening an idea moves the spine. A power pulse climbs it, a swapped
     joint jolts it, and a torque sensor twists it. */
  document.querySelectorAll('.idea summary').forEach(function (s, i) {
    s.addEventListener('click', function () {
      if (s.parentNode.open) return;
      if (i) spine.call(0, i === 1 ? 1 : -1, i === 2); else spine.cheer();
    });
  });

  var homeItems = [];                             // what the home page adds to the search
  if ($('plot')) home();
  function home() {
    /* ---------------------------------------------------------
       GAPCAST CHART
       The table in the page is the source. The chart is drawn from it, and
       when Gapcast's API answers, the table is refreshed and redrawn. If the
       API is down, visitors see the snapshot that ships in the markup.
       --------------------------------------------------------- */
    var plot = $('plot'), table = $('record'), tip = null, active = -1, rows = [];

    function pct(n, d) { return n.toFixed(d === undefined ? 2 : d) + '%'; }

    function readTable() {
      return Array.prototype.map.call(table.tBodies[0].rows, function (tr) {
        return {
          name: tr.cells[0].textContent, avg: tr.hasAttribute('data-avg'),
          fc: parseFloat(tr.cells[1].textContent), base: parseFloat(tr.cells[2].textContent),
          dir: tr.cells[3].textContent
        };
      });
    }

    function draw() {
      rows = readTable();
      var max = Math.ceil(Math.max.apply(null, rows.map(function (r) { return Math.max(r.fc, r.base); })));
      plot.textContent = '';
      plot.style.setProperty('--n', max);
      rows.forEach(function (r, i) {
        var row = el('div', 'prow' + (r.avg ? ' avg' : ''));
        row.style.setProperty('--i', i);
        row.style.setProperty('--b', (r.base / max * 100) + '%');
        row.style.setProperty('--f', (r.fc / max * 100) + '%');
        row.appendChild(el('span', 'pname', r.name));
        var track = el('span', 'track');
        track.appendChild(el('i', 'conn'));
        track.appendChild(el('i', 'pt base'));
        track.appendChild(el('i', 'pt fc'));
        if (r.avg && r.fc < r.base) {
          track.appendChild(el('span', 'val v-f', pct(r.fc)));
          track.appendChild(el('span', 'val v-b', pct(r.base)));
        }
        row.appendChild(track);
        row.addEventListener('pointerenter', function () { show(i); });
        row.addEventListener('click', function () { show(i); });
        plot.appendChild(row);
      });
      var axis = el('div', 'axis');
      for (var t = 0; t <= max; t++) {
        var s = el('span', '', t + '%');
        s.style.left = (t / max * 100) + '%';
        axis.appendChild(s);
      }
      plot.appendChild(axis);
      tip = el('div', 'tip');
      tip.hidden = true;
      tip.setAttribute('role', 'status');
      plot.appendChild(tip);
      active = -1;
    }

    function show(i) {
      var nodes = plot.querySelectorAll('.prow');
      if (active > -1 && nodes[active]) nodes[active].classList.remove('on');
      active = i;
      if (i < 0) { tip.hidden = true; return; }
      var r = rows[i], n = nodes[i];
      n.classList.add('on');
      tip.textContent = '';
      tip.appendChild(el('strong', '', r.name));
      [[pct(r.fc), 'Gapcast miss'], [pct(r.base), 'no-change miss'], [r.dir, 'direction right']].forEach(function (p) {
        var line = el('div');
        line.appendChild(el('strong', '', p[0]));
        line.appendChild(el('span', '', p[1]));
        tip.appendChild(line);
      });
      tip.hidden = false;
      var below = n.offsetTop + n.offsetHeight + 4;
      tip.style.top = (i > rows.length / 2 ? n.offsetTop - tip.offsetHeight - 4 : below) + 'px';
    }

    draw();
    plot.tabIndex = 0;
    plot.setAttribute('role', 'group');
    plot.setAttribute('aria-label', 'Chart of average miss per stock, Gapcast against assuming no change. Use the up and down arrow keys to read each stock, or open the table below.');
    plot.addEventListener('pointerleave', function () { show(-1); });
    plot.addEventListener('blur', function () { show(-1); });
    plot.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); show(Math.min(active + 1, rows.length - 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); show(Math.max(active - 1, 0)); }
      else if (e.key === 'Escape') show(-1);
    });

    function longDate(iso, year) {
      return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US',
        { month: 'long', day: 'numeric', year: year ? 'numeric' : undefined, timeZone: 'UTC' });
    }

    function refresh(d) {
      var t = d.track_record, ev = t.sunday_evening;
      var list = t.per_ticker.map(function (p) {
        return { name: p.name, fc: p.sunday_evening.avg_miss_pct, base: p.avg_gap_pct, dir: p.sunday_evening.direction_hit_rate };
      }).sort(function (a, b) { return b.base - a.base; });
      list.unshift({ name: 'Average', avg: true, fc: ev.avg_miss_pct, base: t.no_change_avg_miss_pct, dir: ev.direction_hit_rate });
      // One malformed number means keep the snapshot rather than publish NaN%.
      var ok = t.weekends > 0 && list.length > 1 && list.every(function (r) {
        return r.name && [r.fc, r.base, r.dir].every(function (n) { return typeof n === 'number' && isFinite(n); });
      });
      // The caption says the forecast beats the baseline, so only swap while that holds.
      if (!ok || ev.avg_miss_pct >= t.no_change_avg_miss_pct) return;

      var body = document.createElement('tbody');
      list.forEach(function (r) {
        var tr = document.createElement('tr');
        if (r.avg) tr.setAttribute('data-avg', '');
        var th = el('th', '', r.name);
        th.scope = 'row';
        tr.appendChild(th);
        [pct(r.fc), pct(r.base), pct(r.dir * 100, 0)].forEach(function (v) { tr.appendChild(el('td', '', v)); });
        body.appendChild(tr);
      });
      table.replaceChild(body, table.tBodies[0]);
      var live = { fc: pct(ev.avg_miss_pct), base: pct(t.no_change_avg_miss_pct), dir: pct(ev.direction_hit_rate * 100, 0), weekends: t.weekends };
      document.querySelectorAll('[data-live]').forEach(function (n) { popIn(n, String(live[n.getAttribute('data-live')])); });
      $('asof').textContent = 'Live from Gapcast: ' + longDate(t.first_friday) + ' to ' + longDate(t.last_friday, true) + '.';
      draw();
    }

    /* The strip under the chart. On a weekend it shows the coming open; on a weekday
       the API has no forecast yet, so it shows how the last one turned out. */
    var live = $('live');
    function weekday(iso) { return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }); }
    function signed(n) { return (n < 0 ? '\u2212' : '+') + Math.abs(n).toFixed(2) + '%'; }
    function num(n) { return typeof n === 'number' && isFinite(n); }

    function fillStrip(d) {
      var main = {}, under = {}, title, status, m = d.market || {};
      (d.forecasts || []).forEach(function (f) { if (num(f.implied_gap_pct)) main[f.ticker] = f.implied_gap_pct; });
      if (Object.keys(main).length > 5) {
        title = 'Where Gapcast expects stocks to open on ' + weekday(m.next_open_date);
        status = 'Change from ' + weekday(m.last_close_date) + '’s close, as of ' +
          new Date(d.prices_as_of_utc).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) + ' in New York';
      } else {
        var w = (d.recent_weekends || []).slice().sort(function (a, b) { return a.friday < b.friday ? 1 : -1; })[0];
        if (!w) throw new Error('no data');
        main = {};
        w.rows.forEach(function (x) {
          if (!num(x.sunday_evening_gap_pct) || !num(x.actual_gap_pct)) return;
          main[x.ticker] = x.sunday_evening_gap_pct;
          under[x.ticker] = 'opened ' + signed(x.actual_gap_pct);
        });
        title = 'How last weekend’s forecast turned out';
        status = 'Sunday 8 PM forecast for ' + longDate(w.monday, true) + ', with the opening change below it';
      }
      live.classList.remove('loading');
      $('liveStatus').classList.remove('shimmer');
      swapText($('liveTitle'), title);
      spine.measure(main);
      $('liveStatus').textContent = status;
      live.querySelectorAll('dd').forEach(function (cell, i) {
        var t = cell.getAttribute('data-t');
        cell.parentNode.hidden = !num(main[t]);
        if (!num(main[t])) return;
        setTimeout(function () { popIn(cell, signed(main[t])); }, still() ? 0 : i * 45);
        cell.nextElementSibling.textContent = under[t] || '';
      });
    }

    function loadLive() {
      var started = Date.now(), ctl = new AbortController();
      var timer = setTimeout(function () { ctl.abort(); }, 6000);
      return fetch('https://gapcast-site.vercel.app/api/forecast', { signal: ctl.signal })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) {
          // Hold the skeleton for a beat so a fast answer doesn't flicker.
          return new Promise(function (ok) { setTimeout(function () { ok(d); }, still() ? 0 : Math.max(0, 700 - (Date.now() - started))); });
        })
        .then(function (d) { refresh(d); fillStrip(d); restock(d.recent_weekends); })
        .catch(function () {
          live.classList.remove('loading');
          live.classList.add('failed');
          $('liveStatus').classList.remove('shimmer');
          $('liveStatus').textContent = 'Live prices aren’t loading right now. The forecast page linked above has the latest.';
        })
        .then(function () { clearTimeout(timer); });
    }

    /* ---------------------------------------------------------
       BEAT GAPCAST: one past weekend, twelve calls, scored against the
       forecast Gapcast published that Sunday. These eight weekends are a
       copy of what its API returns, and the latest ones replace them on load.
       Each is [Monday, [[forecast, how it opened], ...]] in the order of the strip above.
       --------------------------------------------------------- */
    var CALLS = [["2026-12-21",[[-1.42,2.69],[0.34,-0.46],[0.52,1.86],[0.91,4.26],[0.55,1.32],[0.18,1.77],[-0.07,2.11],[-1.32,-1.27],[0.25,0.98],[0.16,0.57],[1.08,0.32],[0.02,0.6]]],["2026-12-14",[[0.81,-0.17],[0.27,0.32],[0.5,0.25],[0.82,0.43],[0.63,0.25],[0.49,0.03],[0.98,2.27],[0.87,-0.61],[0.75,-0.46],[0.67,0.53],[2.31,0.21],[0.58,0.22]]],["2026-12-07",[[-0.53,-6.58],[-0.27,0.86],[-0.1,1.62],[0.16,1.8],[-0.45,0.51],[-0.78,1.98],[0.08,-9.7],[-0.66,-5.68],[-0.54,-0.96],[0.63,0.19],[-1.81,-0.62],[-0.23,-0.52]]],["2026-11-30",[[0.72,-2.11],[0.12,0.14],[0.79,0.23],[1.95,1.27],[1.46,1.01],[0.77,0.3],[1.46,3.75],[1.56,2.3],[1.14,0.7],[0.48,-0.77],[1.33,-0.97],[0.58,0.42]]],["2026-11-23",[[6.83,33.07],[1.45,1.55],[2.54,4.45],[4.56,7.16],[3.65,5.45],[3.06,5.51],[4.6,8.36],[5.92,12.38],[3.87,9.63],[1.3,3.21],[4.99,7.44],[2.38,4.59]]],["2026-11-16",[[1.84,-2.35],[0.45,0.24],[-0.08,0.23],[0.07,-0.66],[0.15,-1.6],[0.13,-0.26],[0.3,-0.83],[-0.73,-5.73],[-0.02,-1.33],[0.18,1.19],[-5.83,-6.53],[0.23,-0.63]]],["2026-11-09",[[-2.6,-7.27],[0.36,0.77],[0.09,2.62],[-0.01,2.55],[0.27,3.86],[0.39,3.43],[-0.2,0.57],[0.61,5.42],[-0.43,0.55],[-0.01,-0.17],[-1.97,-2.52],[0.31,0.62]]],["2026-11-02",[[0.67,1.41],[0.2,-0.57],[0.38,0.4],[1.18,0.94],[0.4,1.11],[0.07,-0.09],[0.47,1.21],[1.57,1.17],[0.56,1.31],[0.27,0.19],[2.18,-2.22],[0.37,0.41]]]];
    var stocks = Array.prototype.map.call(live.querySelectorAll('dd'), function (d) { return { t: d.getAttribute('data-t'), name: d.previousElementSibling.textContent }; });
    var up = $('duelUp'), down = $('duelDown'), again = $('duelAgain'), tape = $('tape'), game = null;
    var YES = '<svg class="yes" viewBox="0 0 24 24"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>', NO = '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg>';

    function restock(weekends) {
      var fresh = (weekends || []).map(function (w) {
        return [w.monday, stocks.map(function (s) {
          var r = (w.rows || []).filter(function (x) { return x.ticker === s.t; })[0];
          return r && num(r.sunday_evening_gap_pct) && num(r.actual_gap_pct) ? [r.sunday_evening_gap_pct, r.actual_gap_pct] : 0;
        })];
      }).filter(function (w) { return playable(w).length > 5; });
      if (fresh.length > 1) CALLS = fresh;
    }
    function playable(w) { return w[1].map(function (r, i) { return i; }).filter(function (i) { return w[1][i] && w[1][i][0] && w[1][i][1]; }); }   // a flat open has no right answer

    function deal() {
      var pool = CALLS.filter(function (w) { return !game || w[0] !== game.day; }), w = pool[Math.floor(Math.random() * pool.length)], order = playable(w);
      for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
      game = { day: w[0], rows: w[1], order: order, n: 0, you: 0, it: 0, most: Math.max.apply(null, order.map(function (k) { return Math.abs(w[1][k][1]); })) };
      tape.innerHTML = '<div class="key"><span></span><span></span><span>You</span><span>Gapcast</span></div>' + order.map(function (k) { return '<div><span class="lane"></span><b>' + (stocks[k].t === 'SP500' ? 'S&amp;P' : stocks[k].t) + '</b><span></span><span></span></div>'; }).join('');
      ask();
    }
    function ask() {
      var over = game.n === game.order.length, had = document.activeElement;
      up.hidden = down.hidden = over; again.hidden = !over;
      if (over && (had === up || had === down)) again.focus({ preventScroll: true });
      if (!over && had === again) up.focus({ preventScroll: true });
      Array.prototype.forEach.call(tape.children, function (c, i) { c.classList.toggle('now', i === game.n + 1); });
      if (over) {
        swapText($('duelName'), game.you > game.it ? 'You won it' : game.you < game.it ? 'Gapcast won it' : 'It’s a dead heat');
        swapText($('duelWhen'), 'You got ' + game.you + ' of ' + game.n + ' right, and Gapcast got ' + game.it + '.');
        if (game.you > game.it) { confetti($('duelName')); spine.cheer(); }
        return;
      }
      var name = stocks[game.order[game.n]].name;
      swapText($('duelName'), name);
      swapText($('duelWhen'), 'Did it open higher or lower on Monday, ' + longDate(game.day, true) + '?');
      up.setAttribute('aria-label', 'Higher, ' + name); down.setAttribute('aria-label', 'Lower, ' + name);
    }
    function call(higher) {
      var k = game.order[game.n], said = game.rows[k][0], was = game.rows[k][1], me = higher === was > 0, it = said > 0 === was > 0, col = tape.children[++game.n];
      game.you += me; game.it += it;
      col.children[0].innerHTML = '<i class="' + (was > 0 ? 'up' : 'down') + '" style="--h:' + Math.max(3, Math.abs(was) / game.most * (innerWidth > 640 ? 60 : 50)).toFixed(1) + '"></i>';
      col.children[2].innerHTML = me ? YES : NO; col.children[3].innerHTML = it ? YES : NO;
      tape.children[0].children[2].textContent = 'You ' + game.you; tape.children[0].children[3].textContent = 'Gapcast ' + game.it;
      swapText($('duelSay'), stocks[k].name + ' opened ' + Math.abs(was).toFixed(2) + '% ' + (was > 0 ? 'higher' : 'lower') + '. ' +
        (me && it ? 'You and Gapcast both had it right.' : me ? 'You had it right and Gapcast didn’t.' : it ? 'Gapcast had it right and you didn’t.' : 'It fooled you and Gapcast both.'));
      spine.call(k, was, me);
      ask();
    }
    up.addEventListener('click', function () { call(true); });
    down.addEventListener('click', function () { call(false); });
    again.addEventListener('click', function () { swapText($('duelSay'), 'This is a different weekend.'); deal(); });
    deal();

    /* --------------------------------------------------------- X-ray: see how the spine is made, in numbers from this device */
    $('xray').addEventListener('click', flipRay);
    function describe() {
      var m = spine.made(), sizes = performance.getEntriesByType ? performance.getEntriesByType('navigation').concat(performance.getEntriesByType('resource').filter(function (r) { return /\/site\.(js|css)$/.test(r.name); })).map(function (r) { return r.encodedBodySize; }) : [],
          kb = sizes.length === 3 && sizes.every(Boolean) && Math.round((sizes[0] + sizes[1] + sizes[2]) / 1024);   // files already in memory report no size, and part of the total would be wrong
      if (!m) return;
      $('tell').innerHTML = 'The glass spine is <b>' + m.triangles.toLocaleString('en-US') + '</b> triangles. Your browser sculpted them from equations in <b>' + (m.ms / 1000).toFixed(1) + ' seconds</b>, ' +
        (kb ? 'out of <b>' + kb + '\u00a0KB</b> of code' : 'out of plain code') + ' with no libraries and no 3D models.';
    }

    if ('IntersectionObserver' in window) {
      var near = new IntersectionObserver(function (e) {
        if (e.some(function (x) { return x.isIntersecting; })) { near.disconnect(); loadLive(); }
      }, { rootMargin: '0px' });
      near.observe(plot);
      near.observe(live);
      if (!motionQ.matches) {
        plot.classList.add('wait');
        var seen = new IntersectionObserver(function (e) {
          if (e[0].isIntersecting) { seen.disconnect(); plot.classList.remove('wait'); }
        }, { threshold: 0.3 });
        seen.observe(plot);
      }
    } else { loadLive(); }

    /* ---------------------------------------------------------
       COURSEFLOW DEMO: tick a course before its prerequisites and it shakes
       and says why. Finish all six and it celebrates.
       --------------------------------------------------------- */
    var planner = $('planner'), say = $('say');
    var courses = Array.prototype.slice.call(planner.querySelectorAll('input'));
    function missing(c) {
      return (c.getAttribute('data-needs') || '').split(' ').filter(function (id) { return id && !$(id).checked; })
        .map(function (id) { return $(id).getAttribute('data-code'); });
    }
    function paintCourses() {
      courses.forEach(function (c) {
        var gap = missing(c), card = c.closest('.course');
        card.classList.toggle('locked', gap.length > 0);
        swapText(card.querySelector('small'), gap.length ? 'Needs ' + gap.join(' and ') : c.getAttribute('data-name'));
      });
    }
    function tell(text, bad) { say.parentNode.classList.toggle('bad', !!bad); swapText(say, text); }
    courses.forEach(function (c) {
      c.addEventListener('change', function () {
        var gap = missing(c), card = c.closest('.course'), code = c.getAttribute('data-code');
        if (c.checked && gap.length) {
          c.checked = false;
          card.classList.add('wrong');
          shake(card);
          tell('You can’t take ' + code + ' yet. Finish ' + gap.join(' and ') + ' first.', true);
          setTimeout(function () { card.classList.remove('wrong'); }, 1600);
          return;
        }
        // Dropping a course also drops whatever depended on it.
        if (!c.checked) for (var again = true; again;) {
          again = false;
          courses.forEach(function (x) { if (x.checked && missing(x).length) { x.checked = false; again = true; } });
        }
        paintCourses();
        var done = courses.filter(function (x) { return x.checked; }).length;
        var open = courses.filter(function (x) { return !x.checked && !missing(x).length; }).length;
        if (done === courses.length) { tell('That’s a valid plan. CourseFlow tracks prerequisites across all four years.'); confetti(planner); }
        else tell(done + ' of 6 planned, and ' + open + (open === 1 ? ' more is open to you.' : ' more are open to you.'));
      });
    });
    paintCourses();

    /* The card leans towards the pointer, with the later semesters floating higher. */
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      var tiltBox = planner.parentNode;
      tiltBox.addEventListener('pointermove', function (e) {
        if (still()) return;
        var r = tiltBox.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        planner.classList.add('tilting');
        planner.style.transform = 'rotateX(' + (-y * 7).toFixed(2) + 'deg) rotateY(' + (x * 8).toFixed(2) + 'deg)';
      });
      tiltBox.addEventListener('pointerleave', function () { planner.classList.remove('tilting'); planner.style.transform = ''; });
    }

    /* --------------------------------------------------------- Course certificate stack */
    var deck = $('deck'), cover = deck.querySelector('.cover');
    function openDeck(on) {
      deck.classList.toggle('open', on);
      cover.setAttribute('aria-expanded', on);
      swapText(cover.querySelector('.txt'), on ? 'Tuck them away again' : 'Show all nine courses');
    }
    cover.addEventListener('click', function () {
      openDeck(!deck.classList.contains('open'));
      cover.classList.remove('sweep');
      void cover.offsetWidth;
      cover.classList.add('sweep');
    });
    cover.addEventListener('animationend', function () { cover.classList.remove('sweep'); });
    cover.addEventListener('pointermove', function (e) {
      var r = cover.getBoundingClientRect();
      cover.style.setProperty('--mx', (100 - (e.clientX - r.left) / r.width * 100).toFixed(1));
    });

    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { if (e[0].isIntersecting) describe(); }, { rootMargin: '600px' }).observe($('under'));

    /* --------------------------------------------------------- Languages */
    var said = $('said'), idle = said.textContent;
    $('tongues').querySelectorAll('button').forEach(function (b) {
      ['pointerenter', 'focus', 'click'].forEach(function (t) { b.addEventListener(t, function () { swapText(said, b.getAttribute('data-say')); }); });
      ['pointerleave', 'blur'].forEach(function (t) { b.addEventListener(t, function () { swapText(said, idle); }); });
    });

    deck.querySelectorAll('li').forEach(function (n) {
      homeItems.push({ g: 'Certificates', label: n.textContent, more: 'Anthropic Academy', run: function () { openDeck(true); go(deck); setTimeout(function () { flash(n); }, 500); } });
    });
  }

  /* --------------------------------------------------------- Like. Kept in this browser only; nothing is counted or sent. */
  var heart = $('heart');
  function paintHeart(on) {
    heart.setAttribute('aria-pressed', on);
    swapText(heart.querySelector('.txt'), on ? 'Thanks for the like' : 'Like this site');
  }
  try { if (localStorage.getItem('liked') === 'yes') paintHeart(true); } catch (e) {}
  heart.addEventListener('click', function () {
    var on = heart.getAttribute('aria-pressed') !== 'true';
    paintHeart(on);
    heart.classList.remove('beat');
    if (on) { void heart.offsetWidth; heart.classList.add('beat'); spine.cheer(); }
    try { localStorage.setItem('liked', on ? 'yes' : 'no'); } catch (e) {}
  });

  /* --------------------------------------------------------- Quick contact */
  var plus = $('plus'), plusBtn = $('plusBtn');
  function openPlus(on) { plus.classList.toggle('open', on); plusBtn.setAttribute('aria-expanded', on); }
  plusBtn.addEventListener('click', function () { openPlus(!plus.classList.contains('open')); });
  if ('IntersectionObserver' in window) {                                         // the same links are right there in these rows
    var linkRows = new Set([plus]), watch = new IntersectionObserver(function (list) {
      linkRows.delete(plus);
      list.forEach(function (e) { if (e.isIntersecting) linkRows.add(e.target); else linkRows.delete(e.target); });
      hush();
    }), lastY = scrollY, reading = false;
    var hush = function () { plus.classList.toggle('away', linkRows.size > 0 || reading || scrollY < innerHeight * .7); };
    addEventListener('scroll', function () {                                        // on phones it steps aside while you read down, and returns when you scroll back up
      var d = scrollY - lastY; if (Math.abs(d) < 12) return;
      lastY = scrollY; if (reading !== d > 0 || scrollY < innerHeight) { reading = d > 0; hush(); }
    }, { passive: true });
    Array.prototype.forEach.call(document.querySelectorAll('.actions'), function (r) { watch.observe(r); });
  }
  document.addEventListener('pointerdown', function (e) {
    if (!plus.contains(e.target)) openPlus(false);
    if (!theme.contains(e.target)) openTheme(false);
  });
  plus.addEventListener('focusout', function (e) { if (e.relatedTarget && !plus.contains(e.relatedTarget)) openPlus(false); });

  /* --------------------------------------------------------- Save contact (vCard needs CRLF) */
  function saveCard() {
    var card = [
      'BEGIN:VCARD', 'VERSION:3.0',
      'N:Appecharla Venkata;Sai Pranav;;;', 'FN:Sai Pranav Appecharla Venkata', 'NICKNAME:Pranav',
      'TITLE:Computer Science Student', 'ORG:University of Massachusetts Amherst',
      'EMAIL;TYPE=INTERNET,PREF:' + MAIL, 'URL:https://pranavappecharla.github.io/',
      'ADR;TYPE=WORK:;;;Amherst;MA;;USA',
      'NOTE:Open to Summer 2027 software and AI internships anywhere. github.com/pranavappecharla - linkedin.com/in/pranavappecharla',
      'REV:' + new Date().toISOString(), 'END:VCARD'
    ].join('\r\n');
    var url = URL.createObjectURL(new Blob([card], { type: 'text/vcard;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = 'Pranav-Appecharla.vcf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('Saved my contact card to your downloads');
  }
  $('saveCard').addEventListener('click', saveCard);

  function sharePage() {
    var url = location.origin + location.pathname;
    if (navigator.share) { navigator.share({ title: document.title, url: url }).catch(function () {}); return; }
    copyText(url).then(function () { toast('Copied the link to this page'); }).catch(function () { toast('The link is in your address bar'); });
  }

  /* ---------------------------------------------------------
     SEARCH PALETTE. Doubles as the menu on small screens.
     Results are read from the page, so they follow the content.
     --------------------------------------------------------- */
  var pal = $('pal'), palInput = $('palInput'), palList = $('palList');
  $('hintKey').textContent = apple ? '⌘K' : 'Ctrl K';

  function go(target, lit) {
    target.scrollIntoView({ behavior: motionQ.matches ? 'auto' : 'smooth', block: lit && target.offsetHeight < 200 ? 'center' : 'start' });
    if (lit) flash(target);
  }
  function flash(target) {
    target.classList.remove('flash');
    void target.offsetWidth;
    target.classList.add('flash');
    setTimeout(function () { target.classList.remove('flash'); }, 1700);
  }
  function open(url) { return function () { window.open(url, '_blank', 'noopener'); }; }

  function buildItems() {
    var out = [];
    navLinks.forEach(function (a) {
      out.push({ g: 'Sections', label: a.textContent, run: function () { var h = a.getAttribute('href'); if (h[0] === '#') go(document.querySelector(h)); else location.href = h; } });
    });
    out.push(
      { g: 'Get in touch', label: 'Copy email', more: MAIL, run: function () { copyMail(); } },
      { g: 'Get in touch', label: 'Book 30 minutes', more: 'Calendly', run: open('https://calendly.com/pranav-appecharla/30min') },
      { g: 'Get in touch', label: 'Save contact', run: saveCard },
      { g: 'Get in touch', label: 'LinkedIn', run: open('https://linkedin.com/in/pranavappecharla') },
      { g: 'Get in touch', label: 'GitHub', run: open('https://github.com/pranavappecharla') },
      { g: 'This page', label: 'View résumé', more: 'PDF', run: open('resume.pdf') },
      { g: 'This page', label: 'Use the light theme', run: function () { setTheme('light'); } },
      { g: 'This page', label: 'Use the dark theme', run: function () { setTheme('dark'); } },
      { g: 'This page', label: 'Match my system theme', run: function () { setTheme('auto'); } },
      { g: 'This page', label: 'Pause or play the animation', run: function () { spine.toggle(); } },
      { g: 'This page', label: 'Turn the X-ray on or off', run: function () { if (innerWidth < 1100 && $('under')) go($('under')); flipRay(); } },
      { g: 'This page', label: navigator.share ? 'Share this page' : 'Copy link to this page', run: sharePage }
    );
    document.querySelectorAll('[data-item]').forEach(function (n) {
      out.push({ g: n.closest('section').querySelector('h2').textContent, label: n.getAttribute('data-item'), more: n.getAttribute('data-more'), run: function () { if (n.tagName === 'DETAILS') n.open = true; go(n, true); } });
    });
    document.querySelectorAll('.certs > li').forEach(function (n) {
      out.push({ g: 'Certificates', label: n.firstChild.textContent.trim(), more: n.querySelector('span').textContent, run: function () { go(n, true); } });
    });
    out = out.concat(homeItems);
    document.querySelectorAll('.tags li').forEach(function (n) {
      out.push({ g: 'Skills', label: n.textContent, more: n.closest('.row').querySelector('h3').textContent, run: function () { go(n, true); } });
    });
    return out;
  }
  var ITEMS = buildItems(), results = [], cur = 0, lastFocus = null;

  /* Whole-phrase hits first, then in-order letters weighted towards word
     starts, so "mcp" finds Model Context Protocol. */
  function match(q, s) {
    if (!q) return { s: 1, hit: [] };
    var ls = s.toLowerCase(), lq = q.toLowerCase(), hit = [], i;
    var at = ls.indexOf(lq);
    if (at > -1) {
      for (i = 0; i < lq.length; i++) hit.push(at + i);
      return { s: at === 0 ? 1000 : 500 - at, hit: hit };
    }
    for (i = 0; i < ls.length && hit.length < lq.length; i++) if (ls[i] === lq[hit.length]) hit.push(i);
    if (hit.length < lq.length) return null;
    var sc = 0;
    hit.forEach(function (p, k) {
      sc += (p === 0 || /[^a-z0-9]/.test(ls[p - 1])) ? 12 : 3;
      if (k && p === hit[k - 1] + 1) sc += 6;
    });
    sc -= (hit[hit.length - 1] - hit[0]) * 0.15;
    // Scattered letters across a long label are noise, not a match.
    return sc / lq.length >= 6 ? { s: sc, hit: hit } : null;
  }

  function label(text, hit) {
    var span = el('span', 'lbl'), on = {};
    hit.forEach(function (i) { on[i] = true; });
    for (var i = 0; i < text.length;) {
      var j = i, m = !!on[i];
      while (j < text.length && !!on[j] === m) j++;
      span.appendChild(m ? el('mark', '', text.slice(i, j)) : document.createTextNode(text.slice(i, j)));
      i = j;
    }
    return span;
  }

  function render() {
    var q = palInput.value.trim();
    $('palClear').classList.toggle('on', palInput.value !== '');
    results = ITEMS.map(function (it) {
      var a = match(q, it.label);
      if (a) return { it: it, s: a.s + 60, hit: a.hit };
      var b = q && (it.g + ' ' + (it.more || '')).toLowerCase().indexOf(q.toLowerCase()) > -1;
      return b ? { it: it, s: 1, hit: [] } : null;
    }).filter(Boolean);
    if (q) results.sort(function (a, b) { return b.s - a.s; });
    palList.textContent = '';
    if (!results.length) {
      palList.appendChild(el('div', 'palempty', 'Nothing here matches “' + q + '”.'));
      palInput.removeAttribute('aria-activedescendant');
      return;
    }
    var group = '';
    results.forEach(function (r, i) {
      if (!q && r.it.g !== group) { group = r.it.g; palList.appendChild(el('div', 'palgroup', group)); }
      var o = el('div', 'palitem');
      o.id = 'opt-' + i;
      o.setAttribute('role', 'option');
      o.setAttribute('data-i', i);
      o.appendChild(label(r.it.label, r.hit));
      if (r.it.more) o.appendChild(el('span', 'more', r.it.more));
      palList.appendChild(o);
    });
    select(0);
  }

  /* Clearing the search lets the old letters drift apart instead of blinking out. */
  function dissolve() {
    var text = palInput.value;
    palInput.value = '';
    render();
    palInput.focus();
    if (still() || !text) return;
    var ghost = el('span', 'ghost'), field = $('field');
    ghost.setAttribute('aria-hidden', 'true');
    field.classList.add('clearing');
    field.appendChild(ghost);
    text.split('').forEach(function (c) {
      var s = el('span', '', c);
      s.style.display = 'inline-block';
      ghost.appendChild(s);
      s.animate([{ opacity: 1, transform: 'none', filter: 'blur(0)' },
        { opacity: 0, transform: 'translate(' + (Math.random() * 18 - 5) + 'px,' + (Math.random() * -20 - 2) + 'px) rotate(' + (Math.random() * 40 - 20) + 'deg) scale(1.15)', filter: 'blur(7px)' }],
        { duration: 300 + Math.random() * 220, delay: Math.random() * 110, easing: 'ease-out', fill: 'both' });
    });
    setTimeout(function () { ghost.remove(); if (!field.querySelector('.ghost')) field.classList.remove('clearing'); }, 560);
  }

  function select(i, scroll) {
    cur = i;
    palList.querySelectorAll('.palitem').forEach(function (n, k) {
      n.setAttribute('aria-selected', k === i);
      if (k === i && scroll) n.scrollIntoView({ block: 'nearest' });
    });
    palInput.setAttribute('aria-activedescendant', 'opt-' + i);
  }
  function fire(i) {
    var r = results[i];
    if (!r) return;
    lastFocus = null;       // the action decides where attention goes next
    closePal();
    r.it.run();
  }
  function openPal() {
    if (pal.open) return;
    lastFocus = document.activeElement;
    pal.showModal();
    palInput.value = '';
    render();
    palList.scrollTop = 0;
    // On touch this is the menu, so don't cover it with the keyboard.
    (matchMedia('(pointer: coarse)').matches ? $('palClose') : palInput).focus();
    document.body.style.overflow = 'hidden';
  }
  function afterClose() {
    document.body.style.overflow = '';
    if (lastFocus && lastFocus !== document.body && document.contains(lastFocus)) lastFocus.focus();
    lastFocus = null;
  }
  function closePal() { if (pal.open) { pal.close(); afterClose(); } }

  $('openSearch').addEventListener('click', openPal);
  $('palClose').addEventListener('click', closePal);
  $('palClear').addEventListener('click', dissolve);
  pal.addEventListener('close', afterClose);
  pal.addEventListener('mousedown', function (e) { if (e.target === pal) closePal(); });
  palInput.addEventListener('input', render);
  palList.addEventListener('click', function (e) {
    var o = e.target.closest('.palitem');
    if (o) fire(+o.getAttribute('data-i'));
  });
  palList.addEventListener('pointermove', function (e) {
    var o = e.target.closest('.palitem');
    if (o && +o.getAttribute('data-i') !== cur) select(+o.getAttribute('data-i'));
  });

  addEventListener('keydown', function (e) {
    if (!e.key) return;     // autofill can fire keydown without a key
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      pal.open ? closePal() : openPal();
      return;
    }
    if (e.key === 'Escape') {
      if (theme.classList.contains('open')) openTheme(false, true);
      if (plus.classList.contains('open')) { openPlus(false); plusBtn.focus(); }
    }
    if (pal.open) {
      if (document.activeElement !== palInput) return;
      if (!results.length) { if (e.key === 'Enter') { e.preventDefault(); shake($('palHead')); } return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); select((cur + 1) % results.length, true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); select((cur - 1 + results.length) % results.length, true); }
      else if (e.key === 'Enter') { e.preventDefault(); fire(cur); }
      return;
    }
    if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); openPal(); }
  });
})();
