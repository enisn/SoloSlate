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
2. Manuel yayın için [iki aşamalı doğrulamayı etkinleştir](https://docs.npmjs.com/configuring-two-factor-authentication/). Hesap kurtarma bilgilerini güvenli bir yerde sakla.
3. Terminalde aşağıdaki komutlarla giriş yap ve hesabı kontrol et. Doğrulama kodunu ve token'ları sohbetlere veya Git'e ekleme.

```sh
npm login --registry=https://registry.npmjs.org/
npm whoami --registry=https://registry.npmjs.org/
npm view soloslate version --registry=https://registry.npmjs.org/
```

Son komutun ilk yayın öncesinde 404 döndürmesi o adla erişilebilir bir paket olmadığını gösterir. Adı rezerve etmez. Ad doluysa sana ait bir scope altında `@kullanici/soloslate` seçeneğini değerlendir.

## Yerel prova

Proje kökünde çalıştır. `prepare` betiği uygulamayı derler. Tarayıcı testi için CHROMIUM_PATH ayarını README'deki gibi yap.

```sh
npm ci
npm test
npm run test:ui
npm pack --dry-run
```

İlk yayından önce lisansı seç, paketlenen bağımlılıkların ve fontların lisans bildirimlerini incele. README kurulum adımlarını yayımlanan komuta göre güncelle. Paket listesinde yalnızca paylaşmak istediğin dosyalar olsun. CLI, sunucu, dört skill, derlenmiş arayüz ve listelenen belgeler bu paketin parçasıdır. Kişisel notlar, örnek proje panoları ve .env gibi gizli dosyalar dahil olmamalı.

## Yalnızca yayın kararı alındığında

`package.json` içindeki [private alanı](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#private) kazara yayını önler. Aşağıdaki hazırlık bu kilidi kaldırır ve paket arşivini üretir. İlk sürüm varsayımı 0.1.0.

```sh
npm pkg delete private
npm pack
tar -tzf soloslate-0.1.0.tgz
```

Arşivi boş bir klasörde `npm install /tam/yol/soloslate-0.1.0.tgz` ile dene. Ardından `./node_modules/.bin/soloslate --help` ve `./node_modules/.bin/soloslate init --skill` ile doğrula.

Son komutlardan ilki [paketi herkese açık yayımlar](https://docs.npmjs.com/creating-and-publishing-unscoped-public-packages/). İncelediğin arşivin aynısını kullan. İkincisi yayını doğrular.

```sh
npm publish ./soloslate-0.1.0.tgz --access public --registry=https://registry.npmjs.org/
npm view soloslate@0.1.0 version --registry=https://registry.npmjs.org/
```

Bu aşamadan sonra kullanıcılar `npx soloslate@0.1.0` ile çalıştırabilir. Aynı ad ve sürüm [tekrar kullanılamaz](https://docs.npmjs.com/cli/v11/commands/npm-publish/). Sonraki düzeltme için `npm version patch --no-git-tag-version` ile sürümü artırabilir, değişiklikleri gözden geçirip yeni arşivi test edebilirsin. Arşivleri Git'e ekleme. Düzenli yayımlarda [GitHub Actions üzerinden Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) değerlendirilebilir.
