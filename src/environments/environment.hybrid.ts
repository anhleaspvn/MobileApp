// Bản hybrid: build bằng `ng build --configuration=hybrid` (thay cho environment.ts).
// Cùng backend ASPONL; app tự chọn đường lúc mở app và khi mất kết nối:
// ưu tiên PUBLIC (nhanh, HTTPS), không tới được thì dùng LOCAL (src/app/core/network/api-route.ts).

export const environment = {
  production: false,
  baseUrl: 'https://api1.airspeedmfg.com.vn:449/api',
  resourceUrl: 'https://api1.airspeedmfg.com.vn:449/resources/file',
  apiLabel: 'HYBRID',
  hybridUrls: {
    public: 'https://api1.airspeedmfg.com.vn:449',
    local: 'http://192.168.10.2:8081',
  },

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
