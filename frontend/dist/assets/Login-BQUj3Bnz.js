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
    gap: 0.65rem;
  }

  .goslot-btn-google:hover {
    background: #f9f9f9;
    border-color: #ccc;
  }

  .goslot-btn-google:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }

  .goslot-google-icon {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
    display: block;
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

  .goslot-divider::before,
  .goslot-divider::after {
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

  .goslot-login-bg h1,
  .goslot-login-bg h2,
  .goslot-login-bg h3,
  .goslot-login-bg h4 {
    color: #1a1a1a !important;
  }

  .goslot-login-bg p,
  .goslot-login-bg span,
  .goslot-login-bg div,
  .goslot-login-bg label,
  .goslot-login-bg a {
    color: #1a1a1a !important;
  }

  .goslot-login-bg .text-muted,
  .goslot-login-bg p.text-muted {
    color: #777777 !important;
  }

  .goslot-login-bg .text-dark {
    color: #1a1a1a !important;
  }

  .goslot-login-bg .border-top {
    border-color: #e0e0e0 !important;
  }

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

    .goslot-btn-green,
    .goslot-btn-google {
      padding: 0.75rem;
    }
  }
`;function g(){let{login:e,updatePassword:t,googleLogin:a}=u(),g=r(),[_,v]=(0,p.useState)(``),[y,b]=(0,p.useState)(``),[x,S]=(0,p.useState)(!1),[C,w]=(0,p.useState)(``),[T,E]=(0,p.useState)(!1),[D,O]=(0,p.useState)(``),[k,A]=(0,p.useState)(!1),[j,M]=(0,p.useState)(``),[N,P]=(0,p.useState)(!1),[F,I]=(0,p.useState)(!1),[L,R]=(0,p.useState)(null),[z,B]=(0,p.useState)(null),[V,H]=(0,p.useState)(!1);d({title:`Login into Toastkart`,description:`Access your centralized merchant dashboard`});let U=()=>`No Internet Connection. Please check your internet connection and try again.`,W=async()=>{let e=new AbortController,t;try{return t=setTimeout(()=>e.abort(),5e3),await fetch(`https://www.google.com/generate_204`,{method:`GET`,mode:`no-cors`,cache:`no-store`,credentials:`omit`,signal:e.signal}),!0}catch{return M(U()),!1}finally{t&&clearTimeout(t)}},G=e=>{try{return JSON.parse(atob(e.split(`.`)[1]))}catch{return null}},K=async e=>{if(!await W())return;if(!e?.credential){M(`Google authentication token was not received.`);return}let t=G(e.credential);t?(B(t),R(e.credential),M(``)):M(`Invalid Google token`)};return(0,m.jsxs)(`div`,{className:`goslot-login-bg`,children:[(0,m.jsx)(`style`,{dangerouslySetInnerHTML:{__html:h}}),(0,m.jsxs)(`nav`,{className:`goslot-nav container-xl mx-auto`,children:[(0,m.jsx)(`div`,{className:`d-flex align-items-center gap-2 cursor-pointer`,onClick:()=>g(`/`),children:(0,m.jsx)(f,{width:160})}),(0,m.jsxs)(`div`,{className:`goslot-nav-links`,children:[(0,m.jsx)(`a`,{href:`/`,className:`text-decoration-none text-dark`,children:`Home`}),(0,m.jsx)(`a`,{href:`/#features`,className:`text-decoration-none text-dark`,children:`Features`}),(0,m.jsx)(`a`,{href:`/portfolio`,className:`text-decoration-none text-dark`,children:`Portfolio`}),(0,m.jsx)(`a`,{href:`/#about`,className:`text-decoration-none text-dark`,children:`About`})]}),(0,m.jsx)(`button`,{onClick:()=>g(`/register`),className:`d-none d-sm-block goslot-btn-green`,style:{width:`auto`,padding:`0.5rem 1.5rem`},children:`Get Started`})]}),(0,m.jsx)(`div`,{className:`d-flex align-items-center justify-content-center px-3`,children:(0,m.jsxs)(`div`,{className:`goslot-login-card`,children:[(0,m.jsxs)(`div`,{className:`text-center mb-4 pb-2`,children:[(0,m.jsx)(`h1`,{className:`fw-bold text-dark mb-2 fs-3`,style:{letterSpacing:`-0.5px`},children:F?`Reset Password`:`Login into Toastkart`}),(0,m.jsx)(`p`,{className:`text-muted fs-6 mb-0`,children:F?`Enter your email and a new password`:`Access your centralized merchant dashboard`})]}),j&&(0,m.jsx)(`div`,{className:`alert alert-danger py-2 px-3 fs-7 mb-4 rounded-3 text-center`,children:j}),z?(0,m.jsxs)(`div`,{className:`text-center pt-2 pb-4`,children:[(0,m.jsx)(`h5`,{className:`mb-3 fw-bold`,children:`Continue with Google`}),(0,m.jsxs)(`div`,{className:`mb-4`,children:[(0,m.jsx)(`img`,{src:z.picture,alt:`Profile`,className:`rounded-circle mb-2`,style:{width:`60px`,height:`60px`},onError:e=>{e.target.style.display=`none`}}),(0,m.jsx)(`p`,{className:`mb-0 fw-semibold`,children:z.name}),(0,m.jsx)(`p`,{className:`text-muted fs-7 mb-0`,children:z.email})]}),(0,m.jsx)(`p`,{className:`fs-7 text-muted mb-4`,children:`This Google account will be used to sign in to Toastkart.`}),(0,m.jsx)(`button`,{type:`button`,className:`goslot-btn-green w-100 mb-3`,onClick:async()=>{if(L){P(!0),M(``);try{if(!await W())return;let e=await a(L);if(e.success){let t=e.user;t?.role===`admin`||t?.email===`admin@gmail.com`?g(`/admin/dashboard`,{replace:!0}):g(`/owner/dashboard`,{replace:!0})}else M(e.message||`Google login failed. Please try again.`)}catch(e){console.error(`Google login failed:`,e),await W()?M(`Google authentication failed. Please try again.`):M(U())}finally{P(!1)}}},disabled:N,children:N?`Continuing...`:`Continue`}),(0,m.jsx)(`button`,{type:`button`,className:`btn btn-link text-decoration-none text-muted p-0 fs-7`,onClick:()=>{B(null),R(null)},disabled:N,children:`Cancel`})]}):F?V?(0,m.jsxs)(`div`,{className:`text-center pt-2`,children:[(0,m.jsxs)(`div`,{className:`alert alert-success py-3 px-3 fs-6 mb-4 rounded-3 text-start`,children:[`Your password for `,(0,m.jsx)(`strong`,{children:_}),` has been updated successfully.`]}),(0,m.jsx)(`button`,{type:`button`,className:`goslot-btn-google mb-3`,onClick:()=>{I(!1),H(!1),v(``),w(``),O(``),M(``)},children:`Back to login`})]}):(0,m.jsxs)(`form`,{onSubmit:async e=>{if(e.preventDefault(),M(``),await W()){if(!/^[a-zA-Z0-9._%+-]+@gmail\.com$/.test(_)){M(`Please enter a valid Gmail address ending with @gmail.com`);return}if(C!==D){M(`Passwords do not match.`);return}P(!0);try{let e=await t(_,C);e.success?H(!0):M(e.message||`Password update failed. Please try again.`)}catch(e){console.error(`Password update failed:`,e),await W()?M(`Password update failed. Please try again.`):M(U())}finally{P(!1)}}},children:[(0,m.jsxs)(`div`,{className:`mb-3`,children:[(0,m.jsx)(`label`,{className:`goslot-label`,children:`EMAIL ADDRESS`}),(0,m.jsx)(`input`,{type:`email`,className:`goslot-input`,required:!0,value:_,onChange:e=>v(e.target.value)})]}),(0,m.jsxs)(`div`,{className:`mb-3`,children:[(0,m.jsx)(`label`,{className:`goslot-label`,children:`NEW PASSWORD`}),(0,m.jsxs)(`div`,{className:`position-relative`,children:[(0,m.jsx)(`input`,{type:T?`text`:`password`,className:`goslot-input`,style:{paddingRight:`2.75rem`},required:!0,value:C,onChange:e=>w(e.target.value)}),(0,m.jsx)(`button`,{type:`button`,className:`position-absolute border-0 bg-transparent d-flex align-items-center justify-content-center`,style:{right:`12px`,top:`50%`,transform:`translateY(-50%)`,color:`#6b7280`,cursor:`pointer`,padding:0},onClick:()=>E(!T),tabIndex:-1,"aria-label":T?`Hide password`:`Show password`,children:T?(0,m.jsx)(c,{size:18}):(0,m.jsx)(l,{size:18})})]})]}),(0,m.jsxs)(`div`,{className:`mb-4`,children:[(0,m.jsx)(`label`,{className:`goslot-label`,children:`RE-ENTER PASSWORD`}),(0,m.jsxs)(`div`,{className:`position-relative`,children:[(0,m.jsx)(`input`,{type:k?`text`:`password`,className:`goslot-input`,style:{paddingRight:`2.75rem`},required:!0,value:D,onChange:e=>O(e.target.value)}),(0,m.jsx)(`button`,{type:`button`,className:`position-absolute border-0 bg-transparent d-flex align-items-center justify-content-center`,style:{right:`12px`,top:`50%`,transform:`translateY(-50%)`,color:`#6b7280`,cursor:`pointer`,padding:0},onClick:()=>A(!k),tabIndex:-1,"aria-label":k?`Hide password`:`Show password`,children:k?(0,m.jsx)(c,{size:18}):(0,m.jsx)(l,{size:18})})]})]}),(0,m.jsx)(`button`,{type:`submit`,className:`goslot-btn-green mb-3`,disabled:N,children:N?`Updating...`:`Update Password`}),(0,m.jsx)(`div`,{className:`text-center`,children:(0,m.jsx)(`button`,{type:`button`,className:`btn btn-link text-decoration-none text-muted p-0`,onClick:()=>{I(!1),M(``)},children:`Cancel`})})]}):(0,m.jsxs)(`form`,{onSubmit:async t=>{if(t.preventDefault(),M(``),await W()){if(!/^[a-zA-Z0-9._%+-]+@gmail\.com$/.test(_)){M(`Please enter a valid Gmail address ending with @gmail.com`);return}P(!0);try{let t=await e(_,y);if(t.success){let e=t.user;e?.role===`admin`||e?.email===`admin@gmail.com`||_.toLowerCase().trim()===`admin@gmail.com`?g(`/admin/dashboard`,{replace:!0}):g(`/owner/dashboard`,{replace:!0})}else M(t.message||`Authentication failed. Please verify your credentials.`)}catch(e){console.error(`Email login failed:`,e),await W()?M(`Authentication failed. Please try again.`):M(U())}finally{P(!1)}}},children:[(0,m.jsxs)(`div`,{className:`mb-3`,children:[(0,m.jsx)(`label`,{className:`goslot-label`,children:`EMAIL ADDRESS`}),(0,m.jsx)(`input`,{type:`email`,className:`goslot-input`,required:!0,value:_,onChange:e=>v(e.target.value)})]}),(0,m.jsxs)(`div`,{className:`mb-4`,children:[(0,m.jsx)(`label`,{className:`goslot-label`,children:`PASSWORD`}),(0,m.jsxs)(`div`,{className:`position-relative`,children:[(0,m.jsx)(`input`,{type:x?`text`:`password`,className:`goslot-input`,style:{paddingRight:`2.75rem`},required:!0,value:y,onChange:e=>b(e.target.value)}),(0,m.jsx)(`button`,{type:`button`,className:`position-absolute border-0 bg-transparent d-flex align-items-center justify-content-center`,style:{right:`12px`,top:`50%`,transform:`translateY(-50%)`,color:`#6b7280`,cursor:`pointer`,padding:0},onClick:()=>S(!x),tabIndex:-1,"aria-label":x?`Hide password`:`Show password`,children:x?(0,m.jsx)(c,{size:18}):(0,m.jsx)(l,{size:18})})]})]}),(0,m.jsxs)(`div`,{className:`d-flex align-items-center justify-content-between mb-4`,children:[(0,m.jsxs)(`label`,{className:`d-flex align-items-center gap-2 cursor-pointer text-muted fs-7`,children:[(0,m.jsx)(`input`,{type:`checkbox`,className:`form-check-input mt-0`,style:{cursor:`pointer`,accentColor:`#FF5722`}}),(0,m.jsx)(`span`,{children:`Keep me logged in`})]}),(0,m.jsx)(`a`,{href:`#`,onClick:e=>{e.preventDefault(),I(!0),M(``)},className:`text-decoration-none fs-7 fw-semibold`,style:{color:`#FF5722`},children:`Forgot password?`})]}),(0,m.jsx)(`button`,{type:`submit`,className:`goslot-btn-green mb-2`,disabled:N,children:N?`Logging in...`:`Log in to dashboard`}),(0,m.jsx)(`div`,{className:`goslot-divider`,children:`OR`}),(0,m.jsx)(`div`,{className:`d-flex justify-content-center`,children:s()?(0,m.jsxs)(`button`,{type:`button`,className:`goslot-btn-google`,onClick:async()=>{P(!0),M(``);try{if(!await W())return;let{idToken:e}=await o();if(!await W())return;if(!e){M(`Google authentication token was not received.`);return}await K({credential:e})}catch(e){if(e?.code===`USER_CANCELLED`)return;console.error(`Native Google login failed:`,e),await W()?M(`Google Sign-In failed. Please try again or use email login.`):M(U())}finally{P(!1)}},disabled:N,children:[!N&&(0,m.jsx)(()=>(0,m.jsxs)(`svg`,{className:`goslot-google-icon`,viewBox:`0 0 48 48`,"aria-hidden":`true`,children:[(0,m.jsx)(`path`,{fill:`#4285F4`,d:`M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15z`}),(0,m.jsx)(`path`,{fill:`#34A853`,d:`M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z`}),(0,m.jsx)(`path`,{fill:`#FBBC05`,d:`M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18z`}),(0,m.jsx)(`path`,{fill:`#EA4335`,d:`M24 11.9c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 5.8 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4z`})]}),{}),N?`Connecting to Google...`:`Continue with Google`]}):(0,m.jsx)(n,{onSuccess:K,onError:async()=>{await W()?M(`Google Login Failed. Please try again.`):M(U()),P(!1)},useOneTap:!1,text:`continue_with`,shape:`pill`,theme:`outline`,size:`large`})}),(0,m.jsxs)(`div`,{className:`text-center mt-4 pt-3 border-top`,children:[(0,m.jsxs)(`span`,{className:`text-muted fs-7`,children:[`Don't have an account?`,` `]}),(0,m.jsx)(i,{to:`/register`,className:`text-decoration-none fw-bold`,style:{color:`#FF5722`},children:`Register here`})]})]})]})})]})}export{g as default};