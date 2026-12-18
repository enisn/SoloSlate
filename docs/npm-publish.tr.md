# SoloSlate'i npm'de yayımlama

## NuGet karşılıkları

| .NET | npm |
| --- | --- |
| .csproj içindeki PackageId ve Version | package.json içindeki name ve version |
| dotnet restore | npm ci |
| dotnet pack | npm pack |
| .nupkg | .tgz |
| dotnet nuget push | npm publish |
| dotnet tool install -g | npm install -g |

## İlk hazırlık

[Public paketler ücretsiz](https://www.npmjs.com/products). GitHub reposunun görünürlüğüyle npm paketinin görünürlüğü birbirinden bağımsızdır. SoloSlate'in kaynak reposu private kalabilir. Yayımlanan arşivin tamamını herkes indirebilir.

1. [npm hesabı aç](https://www.npmjs.com/signup) veya mevcut hesabını kullan. [E-postanı doğrula](https://docs.npmjs.com/creating-a-new-npm-user-account/).
2. Manuel yayın için profil menüsünde **Account → Two-Factor Authentication → Enable 2FA** ile [iki aşamalı doğrulamayı etkinleştir](https://docs.npmjs.com/configuring-two-factor-authentication/). E-postayla gelen giriş kodu bu ayardan bağımsızdır. Hesap kurtarma bilgilerini güvenli bir yerde sakla.
3. Terminalde aşağıdaki komutlarla giriş yap ve hesabı kontrol et. Doğrulama kodunu ve token'ları sohbetlere veya Git'e ekleme.

```sh
npm login --registry=https://registry.npmjs.org/
npm whoami --registry=https://registry.npmjs.org/
npm profile get --registry=https://registry.npmjs.org/ | grep "two-factor auth"
npm view soloslate version --registry=https://registry.npmjs.org/
```

Son komutun ilk yayın öncesinde 404 döndürmesi o adla erişilebilir bir paket olmadığını gösterir. Adı rezerve etmez. Ad doluysa sana ait bir scope altında `@kullanici/soloslate` seçeneğini değerlendir.

## Yerel prova

Bu komutları kaynak kodun bulunduğu proje kökünde çalıştır. Tarayıcı testi için `CHROMIUM_PATH` değişkenine Chromium çalıştırılabilir dosyasının tam yolunu ver. `npm ci` bağımlılıkları kurar. `npm run build` arayüzü ve üçüncü taraf lisans bildirimlerini üretir. Yerelde uygulamayı açmak için `npm start` kullanabilirsin.

```sh
npm ci
npm run build
npm test
npm run test:ui
npm audit
npm pack
tar -tzf soloslate-0.2.0.tgz
npm run test:package -- ./soloslate-0.2.0.tgz
npm publish --dry-run ./soloslate-0.2.0.tgz --access public --registry=https://registry.npmjs.org/
```

`npm pack` sırasında [prepack](https://docs.npmjs.com/cli/v11/using-npm/scripts/) arayüzü yeniden derler. Paket testi seçilen arşivi geçici bir projeye kurar, izin verilen dosyaları, lisansları, dört skill'i, CLI ve HTTP sunucusunu doğrular. Test paketi yüklemez.

SoloSlate MIT lisanslıdır. Fontların, ikonların ve derlenmiş bağımlılıkların bildirimleri `dist/THIRD-PARTY-NOTICES.md` içinde yer alır. Paket yalnızca CLI, sunucu, derlenmiş arayüz, dört skill, README, iki örnek ekran görüntüsü, lisans ve paket bildirimini içerir. GitHub reposunun görünürlüğünü değiştirmek gerekmez. README görselleri aynı npm sürümünden jsDelivr üzerinden sunulur.

## Yayın ve doğrulama

İlk komut incelenen arşivi [herkese açık yayımlar](https://docs.npmjs.com/creating-and-publishing-unscoped-public-packages/). Tarayıcıda bu yayın için doğrulama istenebilir. Sonraki komutlarla kayıtlı sürüm ve paket bütünlüğünü kontrol et. `dist.integrity` ile yerel SHA-512 değerinin eşleşmesi gerekir.

```sh
npm publish ./soloslate-0.2.0.tgz --access public --registry=https://registry.npmjs.org/
npm view soloslate@0.2.0 version dist.integrity --registry=https://registry.npmjs.org/
node -e "console.log('sha512-' + require('node:crypto').createHash('sha512').update(require('node:fs').readFileSync('soloslate-0.2.0.tgz')).digest('base64'))"
```

Boş bir dizinde `npx soloslate@0.2.0 --help` ile son bir kontrol yap. Aynı ad ve sürüm [tekrar kullanılamaz](https://docs.npmjs.com/cli/v11/commands/npm-publish/). Sonraki düzeltme için `npm version patch --no-git-tag-version` ile sürümü artırabilir, README görsel adreslerindeki sürümü güncelleyip yeni arşivi test edebilirsin. Arşivleri Git'e ekleme. Düzenli yayımlarda [GitHub Actions üzerinden Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) değerlendirilebilir.
