// https://industry-043739c72da7.herokuapp.com/
// https://mobileapproxyprod.mobilisepro.com
export const environment = {
  production: true,
  // url: 'https://mobileapproxyprod.mobilisepro.com/https://socampusstaging.mobilisepro.com/be/api/',
  // url1: 'https://mobileapproxyprod.mobilisepro.com/https://socampusstaging.mobilisepro.com/',
  // url2: 'https://socampusstaging.mobilisepro.com/',
  // ssoUrl: 'https://socampusstaging.mobilisepro.com/',
  // liveLocationUrl: 'https://socampusstaging.mobilisepro.com/be/api/gps-mobile/ping',
  // referUrl: 'https://socampusstaging.mobilisepro.com/',
  // isProd: false,
  // url: 'https://mobileapproxyprod.mobilisepro.com/https://socampus.mobilisepro.com/be/api/',
  // url1: 'https://mobileapproxyprod.mobilisepro.com/https://socampus.mobilisepro.com/',
  // url2: 'https://socampus.mobilisepro.com/',
  // ssoUrl: 'https://socampus.mobilisepro.com/',
  // referUrl: 'https://socampus.mobilisepro.com/',
  // liveLocationUrl: 'https://socampus.mobilisepro.com/be/api/gps-mobile/ping',
  // isProd: true,  
  // https://socampusifms.mobilisepro.com/#/auth?login=true
  url: 'https://socampusifms.mobilisepro.com/be/api/', // ios k liye abhi proxy server lagega
  url1: 'https://socampusifms.mobilisepro.com/',
  url2: 'https://socampusifms.mobilisepro.com/',
  ssoUrl: 'https://socampusifms.mobilisepro.com/',
  referUrl: 'https://socampusifms.mobilisepro.com/',
  liveLocationUrl: 'https://socampusifms.mobilisepro.com/be/api/gps-mobile/ping',
  socampusAiUrl: 'https://socampusaidemo.mobilisepro.com/',
  isProd: false,  
  // url: 'https://mobileapproxyprod.mobilisepro.com/https://socampusdev.mobilisepro.com/be/api/', // ios k liye abhi proxy server lagega
  // url1: 'https://mobileapproxyprod.mobilisepro.com/https://socampusdev.mobilisepro.com/',
  // url2: 'https://socampusdev.mobilisepro.com/',
  // ssoUrl: 'https://socampusdev.mobilisepro.com/',
  // referUrl: 'https://socampusdev.mobilisepro.com/',
  // liveLocationUrl: 'https://socampusdev.mobilisepro.com/be/api/gps-mobile/ping',
  // isProd: false,  
  // url: 'https://apac-ad81b25ce966.herokuapp.com/https://socampusdev.mobilisepro.com/be/api/',
  // url1: 'https://apac-ad81b25ce966.herokuapp.com/https://socampusdev.mobilisepro.com/',
  // url2: 'https://socampusdev.mobilisepro.com/',
  // ssoUrl: 'https://socampusdev.mobilisepro.com/',
  // referUrl: 'https://socampusdev.mobilisepro.com/',
  // isProd: false,
  // Native LiveTracker service seedha hit karti hai - proxy sirf Angular HttpClient ke liye hai  
  db: 'socampuseng.db',
  db_location: 'default',
  // Space Management (FMS) — sso/initiate ke baad saari space APIs yahan jaati hain (token2)
  fmsUrl: 'https://fms.onmobilise.com/',
  errMsg: 'Internal Server Error Please try again!!!',
  source: 'Mobile',
  LARAVEL_KEY: '8+Fjns9RCg2HJfhHCirTe6FE3NCHSq+W3014tuKBZH4=',
  aiStudioUrl: 'https://apisuite-aistudio.onmobilise.com/v1/',
  // Parking Management (PMS) - sso/initiate ke baad saari parking APIs yahan (pms_token)
  pmsUrl: 'https://pmsdev.onmobilise.com/api',
  // VMS (Atithi) - visitor management APIs
  vmsUrl: 'https://atithidev.onmobilise.com/api',
  vmsPortalUrl: 'https://atithi.onmobilise.com',
  // SoCampus AI - home page ka "Raise Request" button isi host ka `m/raise` page kholta hai
  
  // Mail Room Management API base, e.g. 'https://mailroom.example.com/api/v1'.
  // Khaali chhodne par base `sso/mailroom` ke url ke origin se banta hai (origin + '/api/v1').
  mailroomUrl: '',
  aiStudioWebProxy: '',
  aiStudioEnv: 'UAT',
  aiStudioKey: 'sk_uat_563438c3bbc50ee36bf2102360e8d9f2ee3df435123f75e3a9c0e7e8f7208afd'
};
