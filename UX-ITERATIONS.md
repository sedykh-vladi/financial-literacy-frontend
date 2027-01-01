# 130 проверок интерфейса «Мои финансы»

27 декабря 2026 года · Локальная версия на основе `8338b47`

## Что проверить первым

- **Быстрая запись.** Введите `150+75,50`, разделите чек на троих, проверьте сумму и нажмите «Записать». Через «⋯» в карточке истории можно закрепить результат для повторного ввода на этом устройстве.
- **История.** Сочетайте слова и дату, снимайте условия по одному, сверьте разницу с выборкой и скачайте CSV. Если перепутаны границы диапазона, их можно поменять местами.
- **План.** Перейдите на следующий месяц и посмотрите предложение перенести лимиты. Действие требует подтверждения внутри приложения. Вручную удалённые и существующие лимиты пропускаются.
- **Аналитика.** Выберите категорию, откройте операции и вернитесь к той же диаграмме. На узком экране диаграммы переключаются сверху.
- **Профиль.** Здесь находятся оформление, плотность истории, управление калькулятором, категории и сведения об отправке.

[Сравнение финансовых сервисов](UX-COMPARISON.md) · [Инструкции по запуску проверок](qa/README.md)

## Как отбирались источники

100 сайтов — редакционная подборка по полезности для мобильной финансовой PWA. В неё вошли первичные руководства по доступности, дизайн-системы, интерфейсы продуктов и 24 финансовых сервиса. Места в таблице отражают порядок работы. Единого объективного рейтинга качества у таких разных ресурсов нет.

Сначала были собраны открытые страницы и аннотации. В каждом цикле я выделял один принцип, менял код и проверял наблюдаемое поведение или свойство в Chromium. При ошибке исправлял шаг и проверял ещё раз. Затем повторил все проверки на итоговом коде в двух движках на синтетических данных. Для части сайтов доступна только публичная страница продукта. Наблюдения и применение принципа в PWA — моя интерпретация. Отдельные изменения развивают одну функцию, например поиск или управление клавиатурой.

Знак ✓ означает успешную автоматическую проверку в Chromium и WebKit. Ссылка ведёт к её точному условию. Ширина указана в CSS-пикселях. Некоторые проверки подтверждают отдельное свойство DOM или CSS, другие воспроизводят целый сценарий. Автоматические тесты не измеряют удовлетворённость людей и не подтверждают полное соответствие WCAG.

## Практики и измерения

- В истории отрисовывается сначала 60 строк. Итоги и CSV рассчитываются по всем совпадениям. Приём уменьшает объём DOM. [Руководство web.dev по отзывчивости](https://web.dev/articles/optimize-inp)
- После сетевой ошибки приложение повторяет запрос с увеличивающимся интервалом до 30 секунд. Учитывается и реальный ответ API, поскольку индикатор сети может ошибаться. [MDN о navigator.onLine](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/onLine)
- Кнопки ввода проверялись на узком экране. Добавлены видимый фокус, подписи диаграмм, режим уменьшенного движения и отдельные индикаторы выбора. [W3C о размерах целей](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) и [видимости фокуса](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)
- Манифест содержит четыре быстрых действия. Отображение зависит от браузера и операционной системы. [MDN о shortcuts](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/shortcuts)

### Измерение фильтрации на 3 000 операциях

Локальный прогон на ширине 390 px, по 11 чередующихся запросов в каждом варианте. Измерялось время обработки события ввода до принудительного пересчёта разметки. Это не полная задержка до показа кадра и не прогноз производительности iPhone.

| Движок | Исходная версия | Итоговая версия | Строк в DOM после поиска | Строк данных в CSV |
| --- | ---: | ---: | ---: | ---: |
| Chromium | 48,7 мс | 5,8 мс | 60 из 1 500 | 1 500 |
| WebKit | 111 мс | 9 мс | 60 из 1 500 | 1 500 |

## Сайты

### Доступность и поля ввода

| № | Открытый источник | Принцип для PWA | Изменение | Проверка |
| ---: | --- | --- | --- | --- |
| 1 | [USWDS](https://designsystem.digital.gov/components/header/) | Ссылка пропускает повторяющуюся навигацию | Добавлен переход с клавиатуры к содержимому открытого раздела | [✓ Расход · 390 px](qa/checks.mjs#L3) |
| 2 | [W3C WAI](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) | Фокус должен оставаться видимым рядом с фиксированной панелью | Добавлен запас прокрутки под нижнюю навигацию | [✓ Расход · 390 px](qa/checks.mjs#L8) |
| 3 | [Tailwind](https://tailwindcss.com/docs/hover-focus-and-other-states) | Отдельное состояние клавиатурного фокуса | Для поля суммы выделяется вся область фокуса | [✓ Расход · 390 px](qa/checks.mjs#L12) |
| 4 | [MDN Mozilla](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion) | У системы есть настройка уменьшения движения | Нажатие и наведение сопровождаются переходами только при согласии на движение | [✓ Расход · 390 px](qa/checks.mjs#L17) |
| 5 | [A11y Project](https://www.a11yproject.com/checklist/) | Контраст элементов и управление касанием | Для усиленного контраста добавлены чёткие границы и отдельное обозначение выбора | [✓ Расход · 390 px](qa/checks.mjs#L21) |
| 6 | [CSS-Tricks](https://css-tricks.com/almanac/properties/f/font-variant-numeric/) | Цифры одной ширины выравнивают суммы | Суммы и лимиты получили табличные цифры | [✓ Расход · 390 px](qa/checks.mjs#L24) |
| 7 | [Google web.dev](https://web.dev/learn/forms/autofill) | Атрибут автозаполнения сообщает назначение данных | В профиле допускается полное имя с автозаполнением | [✓ Профиль · 390 px](qa/checks.mjs#L28) |
| 8 | [NHS](https://service-manual.nhs.uk/design-system/components/hint-text) | Подсказка поясняет назначение поля | Профиль поясняет, где отобразится имя | [✓ Профиль · 390 px](qa/checks.mjs#L32) |
| 9 | [Carbon IBM](https://www.carbondesignsystem.com/building-blocks/core/components/text-input/guidelines) | Ошибочное поле имеет явное состояние | Ошибочная сумма помечается до следующего ввода | [✓ Расход · 390 px](qa/checks.mjs#L36) |
| 10 | [GOV.UK](https://design-system.service.gov.uk/components/error-summary/) | Ошибка должна переводить фокус к месту исправления | При неверной сумме кредита курсор возвращается в поле | [✓ Кредит · 390 px](qa/checks.mjs#L41) |
| 11 | [Ontario](https://designsystem.ontario.ca/components/detail/text-inputs.html) | Размер поля согласуется с ожидаемой длиной | Длинная сумма масштабируется без обрезки на узком экране | [✓ Расход · 320 px](qa/checks.mjs#L46) |
| 12 | [Nord Health](https://nordhealth.design/components/input/) | Единицы указываются рядом с полем | Для экранного диктора уточнены рубли и формат копеек | [✓ Расход · 390 px](qa/checks.mjs#L51) |
| 13 | [Shopify Polaris](https://shopify.dev/docs/api/app-home/latest/web-components/forms/text-field) | Счётчик помогает уложиться в ограничение | Остаток знаков комментария показывается вблизи лимита | [✓ Расход · 390 px](qa/checks.mjs#L55) |
| 14 | [Australian Government Agriculture Design System](https://design-system.agriculture.gov.au/components/text-input) | Заполнитель не заменяет видимую подпись | Комментарий сохраняет подпись при заполнении | [✓ Расход · 390 px](qa/checks.mjs#L60) |
| 15 | [WebAIM](https://webaim.org/techniques/forms/controls) | Переключатели объединены общей подписью | Для направления инвестиции добавлена группа с легендой | [✓ Инвестиции · 390 px](qa/checks.mjs#L65) |
| 16 | [Mailchimp](https://styleguide.mailchimp.com/writing-for-accessibility/) | Понятные подписи без специальных терминов | Чистый поток инвестиций объяснён как взносы минус вывод | [✓ План · 390 px](qa/checks.mjs#L69) |

### Действия, ошибки и обратная связь

| № | Открытый источник | Принцип для PWA | Изменение | Проверка |
| ---: | --- | --- | --- | --- |
| 17 | [GitHub Primer](https://primer.style/product/components/button/) | Один приоритетный призыв к действию | Выделено подтверждение в карточке, ссылка возврата вторична | [✓ История · 390 px](qa/checks.mjs#L73) |
| 18 | [GitLab Pajamas](https://design.gitlab.com/components/button/) | Временно недоступное действие визуально отличается | Курсор и вид сохранения показывают занятость | [✓ Расход · 390 px](qa/checks.mjs#L78) |
| 19 | [Red Hat](https://ux.redhat.com/elements/button/) | Кнопка как отдельное действие над полем | Очистка текущего запроса одной кнопкой | [✓ История · 390 px](qa/checks.mjs#L83) |
| 20 | [Wikimedia Codex](https://doc.wikimedia.org/codex/latest/components/demos/text-input.html) | Быстрая очистка текстового поля | Escape снимает поисковый запрос без сброса других фильтров | [✓ История · 390 px](qa/checks.mjs#L88) |
| 21 | [Canada](https://design-system.canada.ca/en/components/input/) | У поля должна быть ясная задача | Пояснение к диапазону суммы и фильтрам | [✓ История · 390 px](qa/checks.mjs#L93) |
| 22 | [Norway NAV](https://aksel.nav.no/komponenter/core/button) | У действия есть состояние ожидания | Сохранение профиля, инвестиций и плана сообщает о занятости вспомогательным технологиям | [✓ Профиль · 390 px](qa/checks.mjs#L98) |
| 23 | [CMS.gov](https://design.cms.gov/components/button/) | При недоступном действии пользователь должен понять причину | Пустая выборка скрывает неработающую выгрузку | [✓ История · 390 px](qa/checks.mjs#L103) |
| 24 | [VA.gov](https://design.va.gov/components/form/text-input) | Состояние ввода связывается с объяснением ошибки | Дата окончания и сумма до выделяются при перепутанных границах | [✓ История · 390 px](qa/checks.mjs#L108) |
| 25 | [eBay Playbook](https://playbook.ebay.com/design-system/components/button) | Смысл основного действия выражен в подписи | Выгрузка истории показывает число выгружаемых строк | [✓ История · 390 px](qa/checks.mjs#L113) |
| 26 | [Vercel](https://vercel.com/geist/button) | Обратная связь во время обработки действия | При сохранении операции показывается процесс до записи на устройстве | [✓ Расход · 390 px](qa/checks.mjs#L118) |
| 27 | [Radix](https://www.radix-ui.com/primitives/docs/components/dialog) | У диалога есть программно связанный заголовок | У карточки корректно читается назначение и тип операции | [✓ История · 390 px](qa/checks.mjs#L123) |
| 28 | [Headless UI](https://headlessui.com/react/menu) | При закрытии меню восстанавливается фокус | Escape закрывает меню действий бюджета и возвращает фокус | [✓ План · 390 px](qa/checks.mjs#L128) |
| 29 | [Base UI](https://base-ui.com/react/components/popover) | Закрытие всплывающей панели за её пределами | Открыто только одно меню действий, нажатие снаружи его убирает | [✓ План · 390 px](qa/checks.mjs#L133) |
| 30 | [Chakra](https://chakra-ui.com/docs/components/alert) | Внимание к сообщению зависит от его типа | Ошибки плана и имени различимы текстом и оформлением | [✓ Профиль · 390 px](qa/checks.mjs#L138) |
| 31 | [React Aria](https://react-aria.adobe.com/Toast) | Подтверждение находится в поле зрения пользователя | Подтверждение записи показывает категорию, сумму и направление | [✓ Расход · 390 px](qa/checks.mjs#L143) |
| 32 | [MUI](https://mui.com/material-ui/react-snackbar/) | Временное подтверждение не перекрывает следующий ввод | Старые подтверждения скрываются при новом вводе и через шесть секунд, ошибки остаются | [✓ Расход · 390 px](qa/checks.mjs#L148) |
| 33 | [Ant Design](https://ant.design/components/empty/) | Пустое состояние подсказывает следующий шаг | При пустой выдаче доступен единый сброс поиска и фильтров | [✓ История · 390 px](qa/checks.mjs#L153) |
| 34 | [Bootstrap](https://getbootstrap.com/docs/5.3/components/progress/) | Индикатор прогресса сопровождается точным текстовым значением | Диктор читает факт и лимит, в том числе при перерасходе | [✓ План · 390 px](qa/checks.mjs#L158) |
| 35 | [Mantine](https://mantine.dev/core/number-input/) | Разделители разрядов помогают вводить суммы | Разрешены пробелы между тройками цифр при вставке суммы | [✓ Расход · 390 px](qa/checks.mjs#L162) |
| 36 | [Nielsen Norman Group](https://www.nngroup.com/articles/ten-usability-heuristics/) | Указание текущих настроек снижает нагрузку на память | Сводка фильтров показывает число условий даже со свёрнутыми полями | [✓ История · 390 px](qa/checks.mjs#L167) |

### Поиск и навигация

| № | Открытый источник | Принцип для PWA | Изменение | Проверка |
| ---: | --- | --- | --- | --- |
| 37 | [Digital Iceland](https://island.is/en/o/digital-iceland) | Поиск служит отдельной точкой входа | История получила поисковую область с именем для диктора | [✓ История · 390 px](qa/checks.mjs#L172) |
| 38 | [The Guardian](https://www.theguardian.com/international) | Поиск заметен при просмотре рубрик | Встроены значок поиска и короткое название | [✓ История · 390 px](qa/checks.mjs#L176) |
| 39 | [Slack](https://slack.com/intl/en-gb/) | Общий поиск по рабочим материалам | Поиск по сумме и дате вместе с описанием | [✓ История · 390 px](qa/checks.mjs#L180) |
| 40 | [Notion](https://www.notion.com/) | Поиск по материалам рабочего пространства | Слова из разных полей можно объединить одним запросом | [✓ История · 390 px](qa/checks.mjs#L185) |
| 41 | [Zalando](https://www.zalando.co.uk/) | Используется история поиска | Кнопкой можно сохранить один частый запрос в этой вкладке | [✓ История · 390 px](qa/checks.mjs#L190) |
| 42 | [IKEA](https://www.ikea.com/us/en/) | Поиск и его очистка расположены рядом | Условия можно снять по одному, не раскрывая фильтры | [✓ История · 390 px](qa/checks.mjs#L195) |
| 43 | [Decathlon](https://www.decathlon.com/) | Быстрые разделы дополняют полный каталог | В истории есть переключатель всех операций, расходов и доходов | [✓ История · 390 px](qa/checks.mjs#L200) |
| 44 | [Airbnb](https://www.airbnb.com/) | Выбор дат выделен в отдельный шаг | Добавлен выбор целого месяца одной командой | [✓ История · 390 px](qa/checks.mjs#L205) |
| 45 | [Eurostar](https://www.eurostar.com/uk-en) | Дата возврата добавляется после первой даты | Конец периода учитывает начало и не позволяет выбрать более раннюю дату | [✓ История · 390 px](qa/checks.mjs#L210) |
| 46 | [Amtrak](https://www.amtrak.com/home) | Маршрут и выбранные даты задают контекст поездки | Выбранный период отражается в имени файла выгрузки | [✓ История · 390 px](qa/checks.mjs#L215) |
| 47 | [NS](https://www.ns.nl/en) | Переходы между планированием и деталями поездки | Возврат из операции открывает то место истории, откуда вызвана карточка | [✓ История · 390 px](qa/checks.mjs#L220) |
| 48 | [Linear](https://linear.app/) | Рабочие задачи представлены как упорядоченная коллекция | Сортировка прямо из заголовков таблицы с доступной индикацией направления | [✓ История · 390 px](qa/checks.mjs#L225) |
| 49 | [Figma](https://www.figma.com/) | Библиотека компонентов связывает повторяющиеся элементы | Список типов операций связан с выпадающим фильтром и подсказкой для диктора | [✓ История · 390 px](qa/checks.mjs#L230) |
| 50 | [Smashing Magazine](https://www.smashingmagazine.com/) | Переход сразу к списку из шапки | Кнопка «К результатам» сворачивает фильтры и переводит фокус к выдаче | [✓ История · 390 px](qa/checks.mjs#L234) |
| 51 | [A List Apart](https://alistapart.com/) | Для поиска обозначен предмет запроса | Примеры поиска по сумме, дате и словам | [✓ История · 390 px](qa/checks.mjs#L239) |
| 52 | [Mobbin](https://mobbin.com/) | Единый поиск по примерам | Ищутся суммы с рублями и пробелами между тысячами | [✓ История · 390 px](qa/checks.mjs#L244) |
| 53 | [React](https://react.dev/) | Есть команда открытия поиска с клавиатуры | Ctrl или Cmd + K открывает и выделяет запрос истории | [✓ История · 390 px](qa/checks.mjs#L249) |
| 54 | [Vue](https://vuejs.org/) | Поиск — часть общей навигации | В шапке на широком экране есть прямой вызов поиска | [✓ История · 390 px](qa/checks.mjs#L253) |
| 55 | [Angular](https://angular.dev/) | Поиск встроен в документацию | Подсказка о клавишах показывается в профиле | [✓ История · 390 px](qa/checks.mjs#L258) |
| 56 | [Docusaurus](https://docusaurus.io/) | Поиск по документации, публикуемой на разных языках | Запросы с «е» и «ё» равнозначны | [✓ История · 390 px](qa/checks.mjs#L262) |

### Внешний вид и быстрые действия

| № | Открытый источник | Принцип для PWA | Изменение | Проверка |
| ---: | --- | --- | --- | --- |
| 57 | [DesignSystems.surf](https://designsystems.surf/) | Цвет и отступы управляются через общие переменные | Собрана единая палитра поверхностей и границ | [✓ Расход · 390 px](qa/checks.mjs#L267) |
| 58 | [Porsche](https://designsystem.porsche.com/v4/) | Оформление зависит от темы | В настройках появился выбор светлого и тёмного оформления | [✓ Профиль · 390 px](qa/checks.mjs#L271) |
| 59 | [Astro](https://astro.build/) | Темы вынесены в отдельный каталог | Добавлено автоматическое следование системной теме | [✓ Профиль · 390 px](qa/checks.mjs#L276) |
| 60 | [Pinterest](https://gestalt.pinterest.systems/) | Типографика и цвет выделяют приоритеты | Графики и индикаторы получили общую контрастную гамму | [✓ Аналитика · 390 px](qa/checks.mjs#L280) |
| 61 | [Bolt Design](https://boltdesignsystem.com/) | Повторяющиеся элементы оформляются согласованно | Единая высота и состояние нажатия кнопок во всех формах | [✓ Кредит · 390 px](qa/checks.mjs#L285) |
| 62 | [Awwwards](https://www.awwwards.com/) | Выделение отмеченных работ среди остальных | Выбранная категория обозначена галочкой и цветом | [✓ Расход · 390 px](qa/checks.mjs#L289) |
| 63 | [Singapore SGDS](https://www.designsystem.tech.gov.sg/) | Общий набор компонентов облегчает повторное использование | Сводка и форма используют адаптивный промежуток и равный ритм карточек | [✓ Расход · 390 px](qa/checks.mjs#L293) |
| 64 | [Finland Suomi](https://designsystem.suomi.fi/) | Правила типографики работают и на другом языке | Заголовки аккуратно переносятся при увеличенном масштабе | [✓ Расход · 390 px](qa/checks.mjs#L297) |
| 65 | [NL Design System](https://nldesignsystem.nl/) | Иерархия разделов и меню | Название вкладки браузера меняется при переходе между экранами | [✓ План · 390 px](qa/checks.mjs#L301) |
| 66 | [BBC GEL](https://www.bbc.co.uk/gel) | Элементы коллекции как единица навигации | В истории показывается размер выборки и общее количество записей | [✓ История · 390 px](qa/checks.mjs#L304) |
| 67 | [The Washington Post](https://www.washingtonpost.com/) | Самостоятельные статьи сгруппированы по теме | Список недавних операций получил смысловую структуру и заголовок | [✓ Расход · 390 px](qa/checks.mjs#L309) |
| 68 | [Lyft](https://www.lyft.com/) | Режимы работы выбираются в самом начале | При переключении расхода и дохода введённые данные остаются в независимых черновиках | [✓ Расход · 390 px](qa/checks.mjs#L313) |
| 69 | [Bolt](https://bolt.eu/en/) | Короткий путь к заказу услуги | Для клавиатуры суммы задано действие «Готово» | [✓ Расход · 390 px](qa/checks.mjs#L318) |
| 70 | [Stripe](https://stripe.com/gb) | Платежи как самостоятельное действие | Кнопка подтверждения отражает сумму и тип ввода | [✓ Расход · 390 px](qa/checks.mjs#L322) |
| 71 | [Deque](https://www.deque.com/axe/) | Доступность требует повторяемых проверок | Многоуровневые заголовки форм упорядочены | [✓ Расход · 390 px](qa/checks.mjs#L327) |
| 72 | [Spotify](https://open.spotify.com/) | Группировка музыки в коллекции | История группирует дни визуальной границей | [✓ История · 390 px](qa/checks.mjs#L331) |
| 73 | [Dropbox](https://www.dropbox.com/) | Синхронизация файлов между устройствами | В профиле отображается время последней синхронизации | [✓ Профиль · 390 px](qa/checks.mjs#L335) |
| 74 | [Asana](https://asana.com/) | Действия организованы по предмету задачи | Карточка операции открывает только связанную категорию истории | [✓ История · 390 px](qa/checks.mjs#L340) |
| 75 | [Todoist](https://www.todoist.com/features) | Быстрое добавление задачи | Запись из истории открывает новую операцию с выбранной категорией | [✓ История · 390 px](qa/checks.mjs#L345) |
| 76 | [Trello](https://trello.com/) | Входящие задачи собираются в одном месте | Состояние ожидающих отправки записей находится вверху, рядом с соединением | [✓ Расход · 390 px](qa/checks.mjs#L350) |

### Финансовые сервисы

| № | Открытый источник | Принцип для PWA | Изменение | Проверка |
| ---: | --- | --- | --- | --- |
| 77 | [EveryDollar](https://www.ramseysolutions.com/money/everydollar) | В EveryDollar все ожидаемые деньги получают назначение | Доля распределённого дохода и индикатор превышения плана | [✓ План · 390 px](qa/checks.mjs#L354) |
| 78 | [Goodbudget](https://goodbudget.com/) | Виртуальные конверты выделяют отдельную сумму на каждую задачу | Кнопка подставляет весь доступный остаток в лимит с учётом уже выделенной суммы | [✓ План · 390 px](qa/checks.mjs#L358) |
| 79 | [MoneyWiz](https://www.wiz.money/) | MoneyWiz выводит исполнение бюджета | Суммы на распределение пересчитываются ещё до сохранения лимита | [✓ План · 390 px](qa/checks.mjs#L363) |
| 80 | [Spendee](https://www.spendee.com/) | Spendee переводит остаток бюджета в понятную сумму на день | Сколько можно тратить в день по каждой категории до конца текущего или будущего месяца | [✓ План · 390 px](qa/checks.mjs#L368) |
| 81 | [CoinKeeper](https://coinkeeper.me/) | CoinKeeper обращает внимание на близость к лимиту категории | Категории с превышением показаны первыми и помечены текстом | [✓ План · 390 px](qa/checks.mjs#L372) |
| 82 | [YNAB](https://www.ynab.com/features) | YNAB выносит цели планирования в видимую часть интерфейса | В плане можно перейти к изменению лимита касанием названия категории | [✓ План · 390 px](qa/checks.mjs#L377) |
| 83 | [Toshl](https://toshl.com/) | Toshl показывает потоки за месяц в одном обзоре | В плане сумма сбережений названа явно, показана её доля от поступлений | [✓ План · 390 px](qa/checks.mjs#L382) |
| 84 | [Quicken Simplifi](https://www.quicken.com/products/simplifi/) | Simplifi отделяет доступный остаток от дохода | Пояснение к вычислению свободных денег прямо под итогами | [✓ План · 390 px](qa/checks.mjs#L386) |
| 85 | [Money Manager](https://realbyteapps.com/) | Money Manager предлагает обзор операций за месяц | Стрелки для перемещения на месяц вперёд и назад на экране плана | [✓ План · 320 px](qa/checks.mjs#L391) |
| 86 | [Дзен-мани](https://zenmoney.ru/) | Дзен-мани предлагает сравнивать расходы разных периодов | Сравнение расходов с предыдущим календарным месяцем при наличии записей в обоих месяцах | [✓ План · 390 px](qa/checks.mjs#L396) |
| 87 | [Actual Budget](https://actualbudget.org/) | В Actual Budget приоритет отдан локальным данным и планам по конвертам | Перенос недостающих лимитов с назначениями из прошлого месяца одной локальной транзакцией без перезаписи | [✓ План · 390 px](qa/checks.mjs#L401) |
| 88 | [Money Lover](https://moneylover.me/) | Money Lover помогает заметить финансовые события | Количество превышенных лимитов видно сразу под итогами месяца | [✓ План · 390 px](qa/checks.mjs#L406) |
| 89 | [Monarch](https://www.monarch.com/) | В Monarch отдельный отчёт о движении денег | Итоги доходов, расходов и разницы для любой отфильтрованной выборки истории | [✓ История · 320 px](qa/checks.mjs#L411) |
| 90 | [Wallet by BudgetBakers](https://budgetbakers.com/en/products/wallet/) | Wallet ищет закономерности в расходах | Средний чек и максимальная покупка для найденных расходов | [✓ История · 390 px](qa/checks.mjs#L416) |
| 91 | [Starling](https://www.starlingbank.com/features/spending-insights/) | Starling группирует покупки в том числе по продавцу | В карточке можно найти остальные операции с тем же описанием магазина или покупки | [✓ История · 390 px](qa/checks.mjs#L421) |
| 92 | [Rocket Money](https://www.rocketmoney.com/) | В Rocket Money повторяющиеся списания можно увидеть отдельно | Поиск похожих трат по сумме, категории и одинаковому описанию без догадок о подписках | [✓ История · 390 px](qa/checks.mjs#L426) |
| 93 | [Firefly III](https://www.firefly-iii.org/) | Правила превращают короткий ввод в подробную запись | Поле суммы принимает сложение и вычитание нескольких покупок с точностью до копейки | [✓ Расход · 390 px](qa/checks.mjs#L431) |
| 94 | [Splitwise](https://www.splitwise.com/) | Splitwise делит общие траты поровну | Деление чека на 2–99 человек с округлением своей доли до копеек | [✓ Расход · 390 px](qa/checks.mjs#L436) |
| 95 | [Emma](https://emma-app.com/) | Emma позволяет настроить персональные категории | Из формы можно перейти в настройку категории нужного типа и вернуться с черновиком | [✓ Доход · 390 px](qa/checks.mjs#L441) |
| 96 | [N26](https://n26.com/en-eu/bank-account) | N26 разделяет деньги по счетам | Инвестиции можно отфильтровать по активу одной кнопкой выбора | [✓ Инвестиции · 390 px](qa/checks.mjs#L446) |
| 97 | [Vanguard](https://investor.vanguard.com/) | Vanguard показывает состав портфеля | Суммы пополнений и выводов видны отдельно от чистых взносов | [✓ Инвестиции · 390 px](qa/checks.mjs#L451) |
| 98 | [Wise](https://wise.com/gb/) | Wise явно обозначает направление переводов | У движений инвестиций появился знак и цвет относительно инвестиционного счёта | [✓ Инвестиции · 390 px](qa/checks.mjs#L456) |
| 99 | [NerdWallet](https://www.nerdwallet.com/) | NerdWallet предлагает калькулятор кредита | До записи платежа показан будущий остаток с учётом процентов | [✓ Кредит · 390 px](qa/checks.mjs#L461) |
| 100 | [Robinhood](https://robinhood.com/gb/en/) | Явное действие для начала инвестирования | Новый взнос на отфильтрованный счёт заполняет его название автоматически | [✓ Инвестиции · 390 px](qa/checks.mjs#L466) |

## Статьи за два года

Период с 27 декабря 2024 года по 27 декабря 2026 года включительно. В [точном запросе к OpenAlex](https://api.openalex.org/works?filter=from_publication_date%3A2024-12-27%2Cto_publication_date%3A2026-12-27%2Ctype%3Aarticle%2Cis_retracted%3Afalse%2Chas_abstract%3Atrue%2Ctitle.search%3A%22user+experience+design%22+OR+%22user+interface+design%22+OR+%22interaction+design%22+OR+%22usability+testing%22+OR+%22usability+evaluation%22+OR+%22user-centered+design%22+OR+%22web+accessibility%22+OR+%22UX+design%22+OR+%22UI+design%22+OR+%22UI%2FUX%22&sort=cited_by_count%3Adesc&per_page=100&select=id%2Cdoi%2Ctitle%2Cpublication_date%2Ccited_by_count%2Cabstract_inverted_index) нашлось 3 522 публикации. Использованы первые 30 работ в порядке убывания `cited_by_count`. При равном счётчике сохранён порядок ответа. Срез и ссылки отражают момент отбора, каталог со временем меняется.

Параметры — тип article, есть аннотация, отозванные публикации исключены. Поиск по заголовку ограничен фразами “user experience design”, “user interface design”, “interaction design”, “usability testing”, “usability evaluation”, “user-centered design”, “web accessibility”, “UX design”, “UI design” и “UI/UX”.

Это лидеры по цитированию внутри указанной выборки. В неё попадают смежные дисциплины и работы о прототипах. Несколько работ опубликованы в одном журнале. Цитируемость сама по себе не подтверждает качество вывода. Анализ проводился по аннотациям. В таблице приведены мои гипотезы для интерфейса финансового приложения. Авторы статей не тестировали нашу PWA.

| № цикла | Статья и дата | Число цитирований | Интерпретация для PWA | Изменение | Проверка |
| ---: | --- | ---: | --- | --- | --- |
| 101 | [LLM-Style Evidence Cards for Scientific Search Interfaces: A UI/UX Design Framework for Retrieval Transparency, Ranking Trust, and Visual Evidence Hierarchy](https://doi.org/10.51903/ijgd.v3i2.3698) · 2025-10-28 | [64](https://openalex.org/W7203796262) | Проверяемость результата через переход к исходным данным | С диаграммы можно открыть лежащие в её основе операции с сохранением типа, периода и категории | [✓ Аналитика · 390 px](qa/checks.mjs#L471) |
| 102 | [Privacy and Data-Integrity Risk Cards for LLM Agents: A UI/UX Design Framework for Secure Human Oversight under Prompt-Injection Attacks](https://doi.org/10.51903/ijgd.v4i1.3699) · 2026-04-30 | [58](https://openalex.org/W7164489596) | До подтверждения должно быть понятно, какие данные затронуты | Под выгрузкой истории явно указаны формат и присутствие комментариев | [✓ История · 390 px](qa/checks.mjs#L476) |
| 103 | [Enhancing Web Accessibility: Automated Detection of Issues with Generative AI](https://doi.org/10.1145/3729371) · 2025-06-19 | [55](https://openalex.org/W4411450204) | Поиск барьеров должен учитывать визуальную и текстовую части страницы | Кольцевая диаграмма получила доступное название с итогом и типом операции | [✓ Аналитика · 390 px](qa/checks.mjs#L481) |
| 104 | [Evidence-Constrained Incident Visualization Cards for Distributed Cloud Logs: A UI/UX Framework for Turning Hadoop, OpenStack, and ZooKeeper Logs into Actionable SRE Design Interfaces](https://doi.org/10.51903/ijgd.v4i1.3703) · 2026-04-30 | [49](https://openalex.org/W7164575788) | Отделение сигналов об ошибках от обычного состояния | При сбое синхронизации можно запустить повтор из профиля и проверить очередь | [✓ Профиль · 390 px](qa/checks.mjs#L485) |
| 105 | [Development and Usability Evaluation of a Web‐Based Tool for Evidence Implementation in Healthcare: PACES (Practical Application of Clinical Evidence System)](https://doi.org/10.1111/wvn.70039) · 2025-05-23 | [46](https://openalex.org/W4410693439) | Сокращение повторяющихся действий при внедрении процесса | Быстрый выбор вчерашней и сегодняшней даты без перемотки календаря | [✓ Расход · 390 px](qa/checks.mjs#L490) |
| 106 | [Towards Human–AI Synergy in UI Design: Supporting Iterative Generation with LLMs](https://doi.org/10.1145/3773035) · 2026-02-25 | [43](https://openalex.org/W4415622449) | Итеративное редактирование с возможностью изменить выбор | Можно отменить редактирование источника и вернуться к добавлению без переключения месяца | [✓ План · 390 px](qa/checks.mjs#L495) |
| 107 | [LLM-Compatible Visual Brief Cards for AI Infrastructure Capacity Dashboards: A UI/UX Framework for Turning Forecast Risk into Graphic Design Decisions](https://doi.org/10.51903/ijgd.v3i1.3723) · 2025-05-30 | [41](https://openalex.org/W7164514533) | Разделение прогноза и факта на панели показателей | Заголовки отделяют план от фактически записанных денег | [✓ План · 390 px](qa/checks.mjs#L500) |
| 108 | [Penerapan Design Thinking dalam Perancangan UI/UX Website untuk Meningkatkan Pengalaman Pengguna](https://doi.org/10.47970/siskom-kb.v8i3.836) · 2025-05-29 | [38](https://openalex.org/W4410839053) | Интуитивный возврат к привычному состоянию | Один переход от выбранного плана к текущему месяцу | [✓ План · 390 px](qa/checks.mjs#L504) |
| 109 | [Survey on User Interface Design and Interactions for Generative AI Applications](https://doi.org/10.1561/1100000106) · 2025-01-01 | [36](https://openalex.org/W7106817337) | Явное действие пользователя отделено от автоматической подсказки | При автоматическом выборе категории видно, что она предложена на основе истории | [✓ Расход · 390 px](qa/checks.mjs#L509) |
| 110 | [Usability Testing and the System Usability Scale Effectiveness Assessment on Different Sensing Devices of Prototype and Live Web System Counterpart](https://doi.org/10.3390/s26020679) · 2026-01-20 | [35](https://openalex.org/W7125019794) | Реализация требует проверки на разных устройствах | Кнопки добавления, вычитания и деления чека имеют сенсорную зону не меньше 44 пикселей | [✓ Расход · 320 px](qa/checks.mjs#L514) |
| 111 | [Text-Grounded LLM-Assisted Design Rationale Interfaces: Turning Advertising Layout Metadata into Explainable UI/UX Decision Cards](https://doi.org/10.51903/ijgd.v3i1.3713) · 2025-05-30 | [35](https://openalex.org/W7164577025) | Визуальная проверка отделена от формальных критериев | При проверке макета восстановлен контраст поверхности карточек, заливка поля суммы слита с панелью | [✓ Расход · 390 px](qa/checks.mjs#L519) |
| 112 | [LLM-Style Explainable E-Commerce Recommendation Cards: A UI/UX Design Framework for Trust-Calibrated Product Recommendation](https://doi.org/10.51903/ijgd.v3i2.3697) · 2025-10-22 | [34](https://openalex.org/W7203792085) | Основание рекомендации должно быть доступно для оценки | У подсказки категории показано число операций, на которых основан выбор | [✓ Расход · 320 px](qa/checks.mjs#L523) |
| 113 | [Coverage of web accessibility guidelines provided by automated checking tools](https://doi.org/10.1007/s10209-025-01263-x) · 2025-09-18 | [34](https://openalex.org/W4414309801) | Автоматической проверки недостаточно для оценки удобства чтения | Экспорт и размер выборки собраны в одну строку, пояснение к CSV вызывается отдельно | [✓ История · 390 px](qa/checks.mjs#L527) |
| 114 | [Design and usability evaluation of an immersive virtual reality mirrored hand system for upper limb stroke rehabilitation](https://doi.org/10.1038/s41598-025-90698-6) · 2025-02-17 | [34](https://openalex.org/W4407637535) | Двигательные задачи важно проверять в реальном сценарии использования | Увеличены зоны нажатия стрелок месяца и действий в строках плана | [✓ План · 320 px](qa/checks.mjs#L532) |
| 115 | [Analisis Usability Testing Menggunakan Metode System Usability Scale terhadap Kepuasan Pengguna Website Kemahasiswaan Universitas Amikom Purwokerto](https://doi.org/10.61132/uranus.v3i1.673) · 2025-01-20 | [34](https://openalex.org/W4411218740) | Эффективность должна оцениваться на конкретной задаче | Касание доходов или расходов в обзоре показывает историю за выбранный месяц | [✓ Расход · 390 px](qa/checks.mjs#L536) |
| 116 | [Penerapan Metode Design Thinking Dalam Perancangan UI/UX Aplikasi Tafsir Mimpi Menggunakan Figma](https://doi.org/10.33395/jmp.v13i2.14415) · 2025-01-07 | [32](https://openalex.org/W4406161630) | Сценарий мобильного прототипа нужно адаптировать к ограниченному экрану | Переключение между двумя диаграммами на телефоне без длинной прокрутки | [✓ Аналитика · 390 px](qa/checks.mjs#L541) |
| 117 | [Risk-Calibrated Patient-Facing AI Safety Cards: A UI/UX Design Framework for Rubric-Based Medical Risk Communication](https://doi.org/10.51903/ijgd.v3i2.3696) · 2025-10-29 | [31](https://openalex.org/W7203738849) | Сообщение об ограничении должно помогать выбрать следующее действие | Выплата подсказывает конкретную причину ошибки в дате, процентах или превышении остатка | [✓ Кредит · 390 px](qa/checks.mjs#L546) |
| 118 | [Enhancing Digital Business Students Competence through UI/UX Design Training for Digital Product Development](https://doi.org/10.34306/adimas.v6i2.1467) · 2026-05-09 | [29](https://openalex.org/W7161651436) | Обучение через практику на самой задаче | Краткая подсказка о сложении и делении появляется при фокусе в пустом поле | [✓ Расход · 390 px](qa/checks.mjs#L551) |
| 119 | [Structured Visual Brief Interfaces for Advertising Design: A UI/UX Framework for Turning Creative Intentions into Designer-Editable Graphic Design Cards](https://doi.org/10.51903/ijgd.v4i1.3702) · 2026-04-30 | [29](https://openalex.org/W7164570951) | Структурированные данные можно уточнить перед действием | Предпросмотр вычисления суммы при редактировании уже записанной операции | [✓ История · 390 px](qa/checks.mjs#L556) |
| 120 | [UI/UX Design of a Web-Based Student Organizations System Using the Design Thinking Method Approach](https://doi.org/10.37802/joti.v7i1.893) · 2025-04-28 | [29](https://openalex.org/W4410074942) | Сценарий важно проверять через связанные функции продукта | После перехода с диаграммы кнопка возвращает к тем же аналитическим фильтрам | [✓ Аналитика · 390 px](qa/checks.mjs#L561) |
| 121 | [A novel XR-based real-time machine interaction system for Industry 4.0: Usability evaluation in a learning factory](https://doi.org/10.1016/j.jmsy.2025.05.019) · 2025-06-20 | [28](https://openalex.org/W4411482965) | Оперативная обратная связь о состоянии процесса | При вводе суммы видно, какую часть лимита займут уже записанные траты и новая покупка | [✓ Расход · 390 px](qa/checks.mjs#L566) |
| 122 | [Structured human-LLM interaction design reveals exploration and exploitation dynamics in higher education content generation](https://doi.org/10.1038/s41539-025-00332-3) · 2025-06-18 | [28](https://openalex.org/W4411414968) | Переключение между обзором и изучением конкретного объекта | Из графика за день или месяц можно открыть соответствующие покупки в истории | [✓ Аналитика · 390 px](qa/checks.mjs#L571) |
| 123 | [Overcoming Breakdowns in Customer-Chatbot Interaction: Design and Impact of Collaborative Repair Strategies](https://doi.org/10.25300/misq/2025/18742) · 2026-06-01 | [27](https://openalex.org/W4414325780) | Совместное исправление ошибки вместо полного повтора | Перепутанные границы дат и сумм можно поменять местами, сохранив другие условия | [✓ История · 390 px](qa/checks.mjs#L576) |
| 124 | [On AI-Inspired User Interface Design](https://doi.org/10.1109/ms.2025.3536838) · 2025-02-13 | [27](https://openalex.org/W4407450150) | Разные способы представить одну и ту же информацию | В профиле добавлена компактная плотность истории для просмотра большого числа строк | [✓ История · 390 px](qa/checks.mjs#L581) |
| 125 | [Augmented Reality Exergames for Upcoming Cognitive-Motor Rehabilitation: User-Centered Design Approach and User Experience of Healthy Children](https://doi.org/10.2196/69205) · 2025-02-19 | [26](https://openalex.org/W4406531770) | Оценка взаимодействия учитывает эмоциональное восприятие результата | При выплате долга виден прогресс по основному долгу без процентов | [✓ Кредит · 390 px](qa/checks.mjs#L586) |
| 126 | [Implementing Usability Testing for Improved Product Adoption and Satisfaction](https://doi.org/10.63345/jqst.v2i1.174) · 2025-01-03 | [26](https://openalex.org/W4414829721) | Разные пользователи по-разному предпочитают вводить суммы | Дополнительные кнопки калькулятора можно отключить в профиле | [✓ Расход · 390 px](qa/checks.mjs#L591) |
| 127 | [Risk-Calibrated Patient-Facing AI Safety Cards: A UI/UX Benchmark for Explainable Medical AI Response Interfaces](https://doi.org/10.51903/ijgd.v3i2.3709) · 2025-10-22 | [25](https://openalex.org/W7203770164) | До значимого действия нужны конкретные данные о нём | Подтверждение удаления показывает сумму, категорию и дату операции | [✓ История · 390 px](qa/checks.mjs#L596) |
| 128 | [A study of developing administrative Staff's conceptual understanding of generative artificial intelligence through professional Development: Evaluation of a course using tests, surveys and thematic analysis of reflective writings](https://doi.org/10.1016/j.caeai.2025.100444) · 2025-07-07 | [25](https://openalex.org/W4412076710) | Понятное объяснение логики цифрового инструмента | Фильтр похожих операций раскрывает точные критерии совпадения | [✓ История · 390 px](qa/checks.mjs#L602) |
| 129 | [Penerapan Metode Design Thinking untuk Perancangan UI/UX Aplikasi GhosyDonat dalam Meningkatkan Keterlibatan Pengguna](https://openalex.org/W7216420947) · 2025-02-12 | [25](https://openalex.org/W7216420947) | Прототипирование под частые действия на телефоне | Выбор быстрого действия для запуска установленной PWA через меню приложения на поддерживаемых устройствах | [✓ Расход · 390 px](qa/checks.mjs#L607) |
| 130 | [Improving Web Accessibility With an LLM-Based Tool: A Preliminary Evaluation for STEM Images](https://doi.org/10.1109/access.2025.3577519) · 2025-01-01 | [25](https://openalex.org/W4411086507) | У графических данных должен быть текстовый эквивалент | График расходов получил текстовое описание пика, интервала и числа периодов с тратами | [✓ Аналитика · 390 px](qa/checks.mjs#L612) |
