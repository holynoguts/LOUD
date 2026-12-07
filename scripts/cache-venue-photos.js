import { cacheVenuePhotos } from '../src/venue-photos.js';

console.log('Загрузка настоящих фотографий площадок LOUD!...');

const result = await cacheVenuePhotos((index, ok, error) => {
  if (ok) {
    console.log(`Фото ${index + 1}: сохранено`);
  } else {
    console.log(`Фото ${index + 1}: недоступно (${error})`);
  }
});

console.log(`Готово: ${result.successes} из ${result.total} фотографий сохранены.`);
console.log('Они будут доступны через локальный сервер в папке .venue-cache.');
if (result.failures) {
  console.log('Остальные фотографии сайт попробует загрузить при открытии страницы.');
}
