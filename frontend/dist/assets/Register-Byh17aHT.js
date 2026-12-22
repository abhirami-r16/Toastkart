import{_ as e,b as t,i as n,p as r,s as i,t as a}from"./index-D7SEZeh9.js";import{n as o,t as s}from"./nativeGoogleAuth-CHBWSM7S.js";import{t as c}from"./eye-off-Bf34ZvpK.js";import{t as l}from"./eye-BndX722O.js";import{n as u}from"./AuthContext-sGOKQESg.js";import{t as d}from"./useSEO-DP8_EJ7G.js";import{t as f}from"./ToastKartLogo-Blp47QTm.js";var p=t(e(),1),m=a(),h=`
  .goslot-login-bg {
    background: #ffffff;
    min-height: 100vh;
    font-family: system-ui, -apple-system, sans-serif;
  }
  .goslot-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1.5rem 2rem;
  }
  .goslot-nav-links {
    display: none;
  }
  @media (min-width: 768px) {
    .goslot-nav-links {
      display: flex;
      gap: 2rem;
      font-weight: 500;
      color: #1a1a1a;
    }
  }
  .goslot-login-card {
    background: #ffffff;
    border-radius: 24px;
    padding: 3rem;
    width: 100%;
    max-width: 480px;
    box-shadow: 0 20px 40px -15px rgba(0,0,0,0.08);
    border: 1px solid #f0f0f0;
    margin: 2rem auto;
  }
  .goslot-label {
    display: block;
    font-size: 0.75rem;
    font-weight: 700;
    color: #1a1a1a;
    margin-bottom: 0.5rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .goslot-input {
    width: 100%;
    padding: 0.875rem 1rem;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    font-size: 1rem;
    color: #1a1a1a;
    transition: all 0.2s;
    background: #ffffff;
  }
  .goslot-input:focus {
    outline: none;
    border-color: #FF5722;
    background: #ffffff;
    box-shadow: 0 0 0 3px rgba(255, 87, 34, 0.15);
  }
  .goslot-input::placeholder {
    color: #999;
  }
  .goslot-btn-green {
    width: 100%;
    background: linear-gradient(135deg, #FF5722 0%, #FF8A65 100%);
    color: white;
    font-weight: 600;
    padding: 0.875rem;
    border-radius: 9999px;
    border: none;
    cursor: pointer;
    transition: all 0.2s;
    font-size: 1rem;
    box-shadow: 0 4px 15px rgba(255, 87, 34, 0.3);
  }
  .goslot-btn-green:hover {
    background: linear-gradient(135deg, #E64A19 0%, #FF5722 100%);
    transform: translateY(-1px);
    box-shadow: 0 6px 20px rgba(255, 87, 34, 0.4);
  }
  .goslot-btn-google {
    width: 100%;
    background: #ffffff;
    color: #1a1a1a;
    font-weight: 600;
    padding: 0.875rem;
    border-radius: 9999px;
    border: 1px solid #e0e0e0;
    cursor: pointer;
    transition: all 0.2s;
    font-size: 1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
  }
  .goslot-btn-google:hover {
    background: #f9f9f9;
    border-color: #ccc;
  }
  .goslot-divider {
    display: flex;
    align-items: center;
    text-align: center;
    color: #999;
    font-size: 0.75rem;
    font-weight: 600;
    margin: 1.5rem 0;
  }
  .goslot-divider::before, .goslot-divider::after {
    content: '';
    flex: 1;
    border-bottom: 1px solid #e0e0e0;
  }
  .goslot-divider::before {
    margin-right: 1em;
  }
  .goslot-divider::after {
    margin-left: 1em;
  }
  
  /* Overrides for white login theme */
  .goslot-login-bg h1, .goslot-login-bg h2, .goslot-login-bg h3, .goslot-login-bg h4 {
    color: #1a1a1a !important;
  }
  .goslot-login-bg p, .goslot-login-bg span, .goslot-login-bg div, .goslot-login-bg label, .goslot-login-bg a {
    color: #1a1a1a !important;
  }
  .goslot-login-bg .text-muted, .goslot-login-bg p.text-muted {
    color: #777777 !important;
  }
  .goslot-login-bg .text-dark {
    color: #1a1a1a !important;
  }
  .goslot-login-bg .border-top {
    border-color: #e0e0e0 !important;
  }
  
  /* Strength bar styles for register page */
  .strength-bar-container {
    height: 4px;
    width: 100%;
    background: #e5e7eb;
    border-radius: 4px;
    margin-top: 0.5rem;
    overflow: hidden;
  }
  .strength-bar-fill {
    height: 100%;
    transition: all 0.3s ease;
  }

  /* Mobile Responsiveness */
  @media (max-width: 575px) {
    .goslot-login-card {
      padding: 2rem 1.5rem;
      margin: 1rem auto;
      border-radius: 16px;
    }
    .goslot-nav {
      padding: 1rem;
    }
    .goslot-login-bg h1 {
      font-size: 1.5rem !important;
    }
    .goslot-input {
      padding: 0.75rem 1rem;
    }
    .goslot-btn-green, .goslot-btn-google {
      padding: 0.75rem;
    }
  }
`;function g(){let{register:e,googleLogin:t}=u(),a=r(),[g,_]=(0,p.useState)(``),[v,y]=(0,p.useState)(``),[b,x]=(0,p.useState)(``),[S,C]=(0,p.useState)(``),[w,T]=(0,p.useState)(!1),[E,D]=(0,p.useState)(``),[O,k]=(0,p.useState)(``),[A,j]=(0,p.useState)(!1),[M,N]=(0,p.useState)(null),[P,F]=(0,p.useState)(null),I=e=>{try{return JSON.parse(atob(e.split(`.`)[1]))}catch{return null}},L=async e=>{if(!e?.credential){D(`Google authentication token was not received.`);return}let t=I(e.credential);t?(F(t),N(e.credential),D(``)):D(`Invalid Google token`)},R=()=>{D(`Google Registration Failed`)},z=async()=>{j(!0),D(``);try{let{idToken:e}=await o();await L({credential:e})}catch(e){if(e?.code===`USER_CANCELLED`)return;console.error(`Native Google registration failed:`,e),D(e?.message||`Google registration failed. Please try again.`)}finally{j(!1)}},B=async()=>{if(M){j(!0),D(``);try{let e=await t(M);e.success?a(`/owner/dashboard`):D(e.message||`Google registration failed`)}catch(e){console.error(`Google registration failed:`,e),D(`Google authentication failed. Please try again.`)}finally{j(!1)}}};d({title:`Create Account - ToastKart`,description:`Join the ToastKart Ecosystem`});let V=(e=>{if(!e)return{score:0,label:``,color:`transparent`};let t=0;return e.length>=6&&(t+=1),e.length>=10&&(t+=1),/[A-Z]/.test(e)&&(t+=1),/[0-9]/.test(e)&&(t+=1),/[^A-Za-z0-9]/.test(e)&&(t+=1),t<=2?{score:25,label:`Weak`,color:`#ef4444`}:t===3?{score:55,label:`Moderate`,color:`#f59e0b`}:t===4?{score:80,label:`Strong`,color:`#10b981`}:{score:100,label:`Exceptional`,color:`#FF5722`}})(S);return(0,m.jsxs)(`div`,{className:`goslot-login-bg`,children:[(0,m.jsx)(`style`,{dangerouslySetInnerHTML:{__html:h}}),(0,m.jsxs)(`nav`,{className:`goslot-nav container-xl mx-auto`,children:[(0,m.jsx)(`div`,{className:`d-flex align-items-center gap-2 cursor-pointer`,onClick:()=>a(`/`),children:(0,m.jsx)(f,{width:160})}),(0,m.jsxs)(`div`,{className:`goslot-nav-links`,children:[(0,m.jsx)(`a`,{href:`/`,className:`text-decoration-none text-dark`,children:`Home`}),(0,m.jsx)(`a`,{href:`/#features`,className:`text-decoration-none text-dark`,children:`Features`}),(0,m.jsx)(`a`,{href:`/portfolio`,className:`text-decoration-none text-dark`,children:`Portfolio`}),(0,m.jsx)(`a`,{href:`/#about`,className:`text-decoration-none text-dark`,children:`About`})]}),(0,m.jsx)(`button`,{onClick:()=>a(`/login`),className:`d-none d-sm-block goslot-btn-green`,style:{width:`auto`,padding:`0.5rem 1.5rem`},children:`Login`})]}),(0,m.jsx)(`div`,{className:`d-flex align-items-center justify-content-center px-3`,children:(0,m.jsxs)(`div`,{className:`goslot-login-card`,children:[(0,m.jsxs)(`div`,{className:`text-center mb-4 pb-2`,children:[(0,m.jsx)(`h1`,{className:`fw-bold text-dark mb-2 fs-3`,style:{letterSpacing:`-0.5px`},children:`Create Your Account`}),(0,m.jsx)(`p`,{className:`text-muted fs-6 mb-0`,children:`Join the ToastKart Ecosystem`})]}),E&&(0,m.jsx)(`div`,{className:`alert alert-danger py-2 px-3 fs-7 mb-4 rounded-3 text-center`,children:E}),O&&(0,m.jsx)(`div`,{className:`alert alert-success py-2 px-3 fs-7 mb-4 rounded-3 text-center`,children:O}),P?(0,m.jsxs)(`div`,{className:`text-center pt-2 pb-4`,children:[(0,m.jsx)(`h5`,{className:`mb-3 fw-bold`,children:`Continue with Google`}),(0,m.jsxs)(`div`,{className:`mb-4`,children:[(0,m.jsx)(`img`,{src:P.picture,alt:`Profile`,className:`rounded-circle mb-2`,style:{width:`60px`,height:`60px`},onError:e=>e.target.style.display=`none`}),(0,m.jsx)(`p`,{className:`mb-0 fw-semibold`,children:P.name}),(0,m.jsx)(`p`,{className:`text-muted fs-7 mb-0`,children:P.email})]}),(0,m.jsx)(`p`,{className:`fs-7 text-muted mb-4`,children:`This Google account will be used to sign in to Toastkart.`}),(0,m.jsx)(`button`,{type:`button`,className:`goslot-btn-green w-100 mb-3`,onClick:B,disabled:A,children:A?`Continuing...`:`Continue`}),(0,m.jsx)(`button`,{type:`button`,className:`btn btn-link text-decoration-none text-muted p-0 fs-7`,onClick:()=>{F(null),N(null)},disabled:A,children:`Cancel`})]}):(0,m.jsxs)(`form`,{onSubmit:async t=>{if(t.preventDefault(),D(``),!/^[a-zA-Z0-9._%+-]+@gmail\.com$/.test(v)){D(`Please enter a valid Gmail address ending with @gmail.com`);return}j(!0);let n=await e(g,v,b,S,`owner`);n.success?(k(`Registration successful!.`),setTimeout(()=>{a(`/login`)},2e3)):D(n.message||`Registration failed. Please check your credentials.`),j(!1)},children:[(0,m.jsxs)(`div`,{className:`mb-3`,children:[(0,m.jsx)(`label`,{className:`goslot-label`,children:`FULL NAME`}),(0,m.jsx)(`input`,{type:`text`,className:`goslot-input`,required:!0,value:g,onChange:e=>_(e.target.value),placeholder:`John Doe`})]}),(0,m.jsxs)(`div`,{className:`mb-3`,children:[(0,m.jsx)(`label`,{className:`goslot-label`,children:`EMAIL ADDRESS`}),(0,m.jsx)(`input`,{type:`email`,className:`goslot-input`,required:!0,value:v,onChange:e=>y(e.target.value),placeholder:`admin@example.com`})]}),(0,m.jsxs)(`div`,{className:`mb-3`,children:[(0,m.jsx)(`label`,{className:`goslot-label`,children:`PHONE NUMBER`}),(0,m.jsx)(`input`,{type:`tel`,className:`goslot-input`,required:!0,value:b,onChange:e=>x(e.target.value),placeholder:`10-digit phone number`,pattern:`[0-9]{10}`,maxLength:`10`})]}),(0,m.jsxs)(`div`,{className:`mb-4`,children:[(0,m.jsxs)(`div`,{className:`d-flex justify-content-between align-items-center`,children:[(0,m.jsx)(`label`,{className:`goslot-label mb-0`,children:`PASSWORD`}),S&&(0,m.jsx)(`span`,{className:`fs-8 fw-bold`,style:{color:V.color},children:V.label})]}),(0,m.jsxs)(`div`,{className:`position-relative mt-2`,children:[(0,m.jsx)(`input`,{type:w?`text`:`password`,className:`goslot-input`,style:{paddingRight:`2.75rem`},required:!0,value:S,onChange:e=>C(e.target.value),placeholder:`••••••••`}),(0,m.jsx)(`button`,{type:`button`,className:`position-absolute border-0 bg-transparent`,style:{right:`10px`,top:`50%`,transform:`translateY(-50%)`,color:`#6b7280`},onClick:()=>T(!w),tabIndex:-1,children:w?(0,m.jsx)(c,{size:18}):(0,m.jsx)(l,{size:18})})]}),S&&(0,m.jsx)(`div`,{className:`strength-bar-container`,children:(0,m.jsx)(`div`,{className:`strength-bar-fill`,style:{width:`${V.score}%`,backgroundColor:V.color}})})]}),(0,m.jsx)(`button`,{type:`submit`,className:`goslot-btn-green mb-2`,disabled:A,children:A?`Creating Account...`:`Register`}),(0,m.jsx)(`div`,{className:`goslot-divider`,children:`OR`}),(0,m.jsx)(`div`,{className:`d-flex justify-content-center`,children:s()?(0,m.jsx)(`button`,{type:`button`,className:`goslot-btn-google`,onClick:z,disabled:A,children:A?`Connecting to Google...`:`Continue with Google`}):(0,m.jsx)(n,{onSuccess:L,onError:R,useOneTap:!1})}),(0,m.jsxs)(`div`,{className:`text-center mt-4 pt-3 border-top`,children:[(0,m.jsx)(`span`,{className:`text-muted fs-7`,children:`Already have an account? `}),(0,m.jsx)(i,{to:`/login`,className:`text-decoration-none fw-bold`,style:{color:`#FF5722`},children:`Sign In Here`})]})]})]})})]})}export{g as default};