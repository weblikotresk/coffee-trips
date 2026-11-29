/**
 * Кофейные трипы: ответ Google Формы → карточка (2 PNG) → письмо.
 *
 * Установка (один раз):
 *   1. Таблица с ответами формы → Расширения → Apps Script → вставить этот файл.
 *   2. Настройки проекта (шестерёнка) → Свойства скрипта:
 *        RENDER_URL      https://<ваш-проект>.vercel.app/api/render
 *        RENDER_SECRET   тот же секрет, что в Vercel
 *        FIXED_EMAIL     куда слать карточки
 *        DRIVE_FOLDER_ID (необязательно) папка Drive для сохранения PNG
 *   3. Выбрать функцию install → Выполнить → разрешить доступ.
 */

// Заголовки вопросов формы (= заголовки столбцов в таблице).
const QUESTIONS = {
  title: 'Название',
  process: 'Обработка',
  method: 'Способ приготовления',
  photo: 'Фото',
  date: 'Дата дегустации',
  acidity: 'Кислотность',
  bitterness: 'Горечь',
  body: 'Плотность',
  location: 'Локация',
  total: 'Итоговая оценка',
};

// Вопрос «Сетка (множественный выбор)»: строки = вкусы, столбцы 0…5.
// В таблице каждая строка сетки — отдельный столбец «<вопрос> [Цветы]»; название вопроса
// может быть любым («Вкусы», «Колесо вкусов»…), столбец ищется по вкусу в скобках.
const FLAVORS = {
  flowers: 'Цветы',
  citrus: 'Цитрусы',
  berries: 'Ягоды',
  fruits: 'Фрукты',
  fermentation: 'Ферментация / Алкоголь',
  spices: 'Пряности',
  nuts: 'Орехи / Шоколад',
  sweetness: 'Сладость',
};

const STATUS_COLUMNS = ['Статус карточки', 'PNG лицо', 'PNG оборот'];
const MAX_PHOTO_BYTES = 3 * 1024 * 1024; // запас под лимит тела запроса Vercel (4.5 МБ после base64)

function install() {
  const ss = SpreadsheetApp.getActive();
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'handleFormSubmit')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('handleFormSubmit').forSpreadsheet(ss).onFormSubmit().create();
  checkConfig_();
  SpreadsheetApp.getActive().toast('Триггер установлен. Новые ответы формы будут превращаться в карточки.');
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Карточки')
    .addItem('Пересоздать для выделенной строки', 'regenerateSelected')
    .addItem('Установить триггер', 'install')
    .addToUi();
}

function handleFormSubmit(e) {
  if (e && e.range) {
    processRow_(e.range.getSheet(), e.range.getRow());
    return;
  }
  // Запуск кнопкой «Выполнить» в редакторе: события нет — берём последний ответ формы.
  const sheet = SpreadsheetApp.getActive().getSheets().find((s) => s.getFormUrl()) || SpreadsheetApp.getActiveSheet();
  const row = sheet.getLastRow();
  if (row < 2) throw new Error('В листе «' + sheet.getName() + '» нет ответов формы.');
  console.log('Ручной запуск: лист «' + sheet.getName() + '», строка ' + row);
  processRow_(sheet, row);
}

function regenerateSelected() {
  const sheet = SpreadsheetApp.getActiveSheet();
  const row = sheet.getActiveRange().getRow();
  if (row < 2) throw new Error('Выделите строку с ответом (не заголовок).');
  processRow_(sheet, row);
  SpreadsheetApp.getActive().toast('Карточка для строки ' + row + ' отправлена.');
}

function processRow_(sheet, row) {
  const cfg = checkConfig_();
  const status = statusColumns_(sheet);
  try {
    const values = rowObject_(sheet, row);
    const payload = buildPayload_(values);
    console.log('Строка ' + row + ': «' + payload.title.replace(/\s*\n\s*/g, ' ') + '», фото ' +
      (payload.photo ? Math.round(payload.photo.length * 0.75 / 1024) + ' КБ' : 'нет'));
    const started = Date.now();
    const cards = render_(cfg, payload);
    console.log('Рендер: ' + ((Date.now() - started) / 1000).toFixed(1) + ' с');
    const name = fileName_(payload.title, row);
    const title = payload.title.replace(/\s*\n\s*/g, ' ');

    const front = Utilities.newBlob(Utilities.base64Decode(cards.front), 'image/png', name + ' — лицо.png');
    const back = Utilities.newBlob(Utilities.base64Decode(cards.back), 'image/png', name + ' — оборот.png');

    let links = ['', ''];
    if (cfg.folderId) {
      const folder = DriveApp.getFolderById(cfg.folderId);
      links = [folder.createFile(front).getUrl(), folder.createFile(back).getUrl()];
    }

    MailApp.sendEmail({
      to: cfg.email,
      subject: '☕ Кофейный трип: ' + title,
      htmlBody:
        '<p>Свежий кофейный трип готов — <b>' + html_(title) + '</b>.</p>' +
        '<p>Лицо и оборот карточки ниже, в полном размере — во вложениях.</p>' +
        '<p><img src="cid:front" style="width:100%;max-width:640px"></p>' +
        '<p><img src="cid:back" style="width:100%;max-width:640px"></p>',
      inlineImages: { front: front, back: back },
      attachments: [front, back],
    });

    console.log('Письмо отправлено на ' + cfg.email);
    sheet.getRange(row, status[0], 1, 3).setValues([['OK ' + timestamp_(), links[0], links[1]]]);
  } catch (err) {
    const message = String(err && err.message ? err.message : err);
    sheet.getRange(row, status[0]).setValue('ОШИБКА: ' + message);
    MailApp.sendEmail(cfg.email, 'Карточка не собралась (строка ' + row + ')',
      'Ошибка: ' + message + '\n\nИсправьте ответ в таблице и выберите «Карточки → Пересоздать для выделенной строки».');
    throw err;
  }
}

function buildPayload_(v) {
  const payload = {
    title: str_(v[QUESTIONS.title]),
    process: str_(v[QUESTIONS.process]),
    method: str_(v[QUESTIONS.method]),
    date: date_(v[QUESTIONS.date] || v['Отметка времени']),
    acidity: v[QUESTIONS.acidity],
    bitterness: v[QUESTIONS.bitterness],
    body: v[QUESTIONS.body],
    location: str_(v[QUESTIONS.location]),
    total: v[QUESTIONS.total],
    flavors: {},
  };
  const missing = [];
  Object.keys(FLAVORS).forEach((key) => {
    const header = flavorHeader_(v, FLAVORS[key]);
    if (!header) return missing.push(FLAVORS[key]);
    const answer = v[header];
    payload.flavors[key] = answer === '' || answer == null ? 0 : parseFloat(String(answer).replace(',', '.'));
  });
  if (missing.length) {
    throw new Error('не найдены столбцы вкусов: ' + missing.join(', ') +
      '. Строки сетки должны называться: ' + Object.keys(FLAVORS).map((k) => FLAVORS[k]).join(', '));
  }
  const photoId = driveId_(v[QUESTIONS.photo]);
  if (photoId) payload.photo = photoBase64_(photoId);
  return payload;
}

function render_(cfg, payload) {
  const res = UrlFetchApp.fetch(cfg.url, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'X-Secret': cfg.secret },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  const code = res.getResponseCode();
  let body;
  try {
    body = JSON.parse(res.getContentText());
  } catch (e) {
    body = { error: res.getContentText().slice(0, 300) };
  }
  if (code !== 200) throw new Error('рендерер ответил ' + code + ': ' + (body.error || ''));
  return body;
}

/**
 * Фото из формы лежит в Drive владельца формы. Большие файлы и HEIC (iPhone) берём
 * JPEG-превью, которое Drive делает сам.
 */
function photoBase64_(fileId) {
  const file = DriveApp.getFileById(fileId);
  const isHeic = /hei[cf]/i.test(file.getMimeType()) || /\.hei[cf]$/i.test(file.getName());
  if (!isHeic && file.getSize() <= MAX_PHOTO_BYTES) return Utilities.base64Encode(file.getBlob().getBytes());

  const token = ScriptApp.getOAuthToken();
  const meta = JSON.parse(UrlFetchApp.fetch(
    'https://www.googleapis.com/drive/v3/files/' + fileId + '?fields=thumbnailLink',
    { headers: { Authorization: 'Bearer ' + token } }).getContentText());
  if (!meta.thumbnailLink) throw new Error('Drive ещё не сделал превью фото — попробуйте пересоздать через минуту');
  const thumb = UrlFetchApp.fetch(meta.thumbnailLink.replace(/=s\d+$/, '=s1600'),
    { headers: { Authorization: 'Bearer ' + token } });
  return Utilities.base64Encode(thumb.getBlob().getBytes());
}

// ---------- helpers ----------

function checkConfig_() {
  const p = PropertiesService.getScriptProperties();
  const cfg = {
    url: p.getProperty('RENDER_URL'),
    secret: p.getProperty('RENDER_SECRET'),
    email: p.getProperty('FIXED_EMAIL'),
    folderId: p.getProperty('DRIVE_FOLDER_ID'),
  };
  const missing = ['RENDER_URL', 'RENDER_SECRET', 'FIXED_EMAIL'].filter((k) => !p.getProperty(k));
  if (missing.length) throw new Error('Не заданы свойства скрипта: ' + missing.join(', '));
  return cfg;
}

function rowObject_(sheet, row) {
  const width = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, width).getValues()[0];
  const values = sheet.getRange(row, 1, 1, width).getValues()[0];
  const obj = {};
  headers.forEach((h, i) => (obj[String(h).trim()] = values[i]));
  return obj;
}

/** Колонки статуса справа от ответов; создаются при первом запуске. */
function statusColumns_(sheet) {
  const width = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, width).getValues()[0].map(String);
  const first = headers.indexOf(STATUS_COLUMNS[0]);
  if (first >= 0) return [first + 1, first + 2, first + 3];
  sheet.getRange(1, width + 1, 1, 3).setValues([STATUS_COLUMNS]);
  return [width + 1, width + 2, width + 3];
}

/** Столбец «<что угодно> [<вкус>]»; пробелы и регистр не важны. */
function flavorHeader_(values, label) {
  const norm = (s) => String(s).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, '');
  const want = '[' + norm(label) + ']';
  return Object.keys(values).find((h) => norm(h).endsWith(want));
}

function driveId_(value) {
  const m = String(value || '').match(/[-\w]{25,}/);
  return m ? m[0] : '';
}

function date_(value) {
  if (Object.prototype.toString.call(value) === '[object Date]') {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), 'dd/MM/yyyy');
  }
  return str_(value);
}

function str_(value) {
  return value == null ? '' : String(value).trim();
}

function html_(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function fileName_(title, row) {
  const clean = title.replace(/\s*\n\s*/g, ' ').replace(/[\\/:*?"<>|]/g, '').slice(0, 60);
  return clean || 'Карточка ' + row;
}

function timestamp_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm');
}
