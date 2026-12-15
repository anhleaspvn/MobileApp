// Bản public: build bằng `ng build --configuration=public` (thay cho environment.ts).
// Cùng backend với bản local, chỉ khác đường vào qua IP public.

export const environment = {
  production: false,
  baseUrl: 'https://api1.airspeedmfg.com.vn:449/api',
  resourceUrl: 'https://api1.airspeedmfg.com.vn:449/resources/file',
  apiLabel: 'PUBLIC',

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
