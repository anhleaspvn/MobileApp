// This file can be replaced during build by using the `fileReplacements` array.
// `ng build --prod` replaces `environment.ts` with `environment.prod.ts`.
// The list of file replacements can be found in `angular.json`.

export const environment = {
  production: false,
  baseUrl: 'http://localhost:59624/api', // Sử dụng test local Visual Studio
  resourceUrl: 'http://localhost:59624/resources/file',
  // Bản local (mặc định). Bản public: environment.public.ts (--configuration=public)
  // Cổng 8081 = site ASPONL (cùng backend với api1:449); cổng 80 là site ASPProject cũ
  //baseUrl: 'https://api1.airspeedmfg.com.vn:449/api',
  //resourceUrl: 'https://api1.airspeedmfg.com.vn:449/resources/file',
  apiLabel: 'LOCAL',

  token: {
    key: 'l_at'
  },
  storage: {
    dataCode: 'd_code',
    softwareId: 'l_sw'
  },
  baseColor: '#2196f2',
  mapApiKey: 'AIzaSyCwhBrALKTDSdaKSwo9fbp4htPzkvjWuxA'
};
//  * to ignore zone related error stack frames such as `zone.run`, `zoneDelegate.invokeTask`.
//  */
// import 'zone.js/plugins/zone-error';  // Included with Angular CLI.
