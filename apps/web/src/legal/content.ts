import { OPERATOR } from './operator';

export type Lang = 'uz' | 'ru' | 'en';
export type LegalPage = 'privacy' | 'terms' | 'delete-account';
export const LANGS: Lang[] = ['uz', 'ru', 'en'];
export const PAGES: LegalPage[] = ['privacy', 'terms', 'delete-account'];

export interface Doc {
  title: string;
  sections: { h: string; p: string[] }[];
}

const O = OPERATOR;
const contact = (lang: Lang) =>
  [O.email, O.phone].filter(Boolean).join(lang === 'en' ? ' or ' : lang === 'ru' ? ' или ' : ' yoki ');

export const UI: Record<Lang, { updated: string; privacy: string; terms: string; deletion: string; tagline: string }> = {
  uz: {
    updated: 'Oxirgi yangilanish',
    privacy: 'Maxfiylik siyosati',
    terms: 'Foydalanish shartlari',
    deletion: 'Hisobni o‘chirish',
    tagline: 'Mahalladan uy taomlari',
  },
  ru: {
    updated: 'Последнее обновление',
    privacy: 'Политика конфиденциальности',
    terms: 'Условия использования',
    deletion: 'Удаление аккаунта',
    tagline: 'Домашняя еда от соседей',
  },
  en: {
    updated: 'Last updated',
    privacy: 'Privacy policy',
    terms: 'Terms of use',
    deletion: 'Delete your account',
    tagline: 'Home cooking from your neighbours',
  },
};

export const DOCS: Record<LegalPage, Record<Lang, Doc>> = {
  // ───────────────────────────── privacy ─────────────────────────────
  privacy: {
    en: {
      title: 'Privacy policy',
      sections: [
        {
          h: 'Who we are',
          p: [
            `Taomly is a marketplace where home cooks in Uzbekistan sell homemade food to people nearby. It is run by ${O.name}, ${O.address} (“we”). Contact: ${contact('en')}.`,
          ],
        },
        {
          h: 'What we collect',
          p: [
            'Your phone number (to sign in with an SMS code), your name and, if you add one, a profile photo.',
            'Delivery addresses and, only when you allow it, your location (to show cooks near you and fill in an address).',
            'Your orders, chat messages with the cook or buyer, reviews and review photos.',
            'If you sell food: your kitchen name and address, kitchen and dish photos, the photo of your ID document (to verify cooks), your schedule and earnings.',
            'Technical data: a push-notification token for your phone, crash reports and anonymous usage statistics (without your phone number or messages).',
          ],
        },
        {
          h: 'Why we use it',
          p: [
            'To run the service: sign-in, showing dishes near you, placing and delivering orders, chat, notifications, payouts to cooks.',
            'To keep people safe: verifying cooks, handling reports and disputes, stopping fraud and abuse.',
            'To meet legal duties, for example keeping order and payment records for tax purposes.',
          ],
        },
        {
          h: 'Who can see it',
          p: [
            'The cook sees your name, phone number, delivery address and note only for your order. You see the cook’s pickup address after they accept your order.',
            'Other users see your first name and the first letter of your last name next to your reviews.',
            'Service providers that work for us: Supabase (database and file storage), Eskiz (sending SMS codes), Expo (push notifications), Sentry (crash reports), PostHog (usage statistics) and, when online payment is available, Click and Payme. They may use the data only to provide their service to us.',
            'We do not sell your personal data and we do not show ads.',
          ],
        },
        {
          h: 'Where it is stored',
          p: [`Data is stored on ${O.dataLocation.en}. All connections are encrypted (HTTPS). ID document photos are kept in private storage that only our admins can open.`],
        },
        {
          h: 'How long we keep it',
          p: [
            'We keep your data while your account exists. When you delete your account, we delete your name, phone number, photos, addresses, messages and reviews.',
            'Records of completed orders and payments are kept without your name or contact details for as long as the law requires (usually up to 5 years).',
          ],
        },
        {
          h: 'Your choices and rights',
          p: [
            'You can change your name, photo, addresses and language in the app at any time.',
            'You can delete your account in the app (Profile → Delete account) or by following the steps on our “Delete your account” page.',
            'You can turn off location, camera, photos and notifications in your phone settings; the app keeps working without them.',
            `You can ask what data we hold about you or ask us to correct it: ${contact('en')}.`,
          ],
        },
        {
          h: 'Children',
          p: ['Taomly is not meant for children under 16. Cooks must be at least 18.'],
        },
        {
          h: 'Changes',
          p: ['If we change this policy in an important way, we will tell you in the app before the change takes effect.'],
        },
      ],
    },
    ru: {
      title: 'Политика конфиденциальности',
      sections: [
        {
          h: 'Кто мы',
          p: [
            `Taomly — площадка, где домашние повара в Узбекистане продают домашнюю еду соседям. Сервисом управляет ${O.name}, ${O.address} («мы»). Связь: ${contact('ru')}.`,
          ],
        },
        {
          h: 'Какие данные мы собираем',
          p: [
            'Номер телефона (для входа по SMS-коду), имя и, если вы добавите, фото профиля.',
            'Адреса доставки и, только с вашего разрешения, местоположение (чтобы показать поваров рядом и заполнить адрес).',
            'Ваши заказы, сообщения в чате с поваром или покупателем, отзывы и фото к ним.',
            'Если вы продаёте еду: название и адрес кухни, фото кухни и блюд, фото документа (для проверки поваров), график и доход.',
            'Технические данные: токен push-уведомлений, отчёты об ошибках и анонимная статистика использования (без номера телефона и сообщений).',
          ],
        },
        {
          h: 'Зачем',
          p: [
            'Чтобы сервис работал: вход, блюда рядом, оформление и доставка заказов, чат, уведомления, выплаты поварам.',
            'Для безопасности: проверка поваров, разбор жалоб и споров, защита от мошенничества.',
            'Для выполнения закона, например хранение записей о заказах и платежах для налогового учёта.',
          ],
        },
        {
          h: 'Кто видит данные',
          p: [
            'Повар видит ваше имя, телефон, адрес доставки и комментарий только по вашему заказу. Адрес самовывоза повара вы видите после того, как он примет заказ.',
            'Другие пользователи видят ваше имя и первую букву фамилии рядом с отзывами.',
            'Наши подрядчики: Supabase (база данных и хранение файлов), Eskiz (SMS-коды), Expo (push-уведомления), Sentry (отчёты об ошибках), PostHog (статистика) и, когда появится онлайн-оплата, Click и Payme. Они используют данные только для оказания услуг нам.',
            'Мы не продаём ваши данные и не показываем рекламу.',
          ],
        },
        {
          h: 'Где хранятся данные',
          p: [`Данные хранятся на ${O.dataLocation.ru}. Все соединения зашифрованы (HTTPS). Фото документов хранятся в закрытом хранилище, доступном только администраторам.`],
        },
        {
          h: 'Как долго',
          p: [
            'Пока существует ваш аккаунт. При удалении аккаунта мы удаляем имя, телефон, фото, адреса, сообщения и отзывы.',
            'Записи о выполненных заказах и платежах хранятся без имени и контактов столько, сколько требует закон (обычно до 5 лет).',
          ],
        },
        {
          h: 'Ваши права',
          p: [
            'Имя, фото, адреса и язык можно изменить в приложении в любой момент.',
            'Удалить аккаунт можно в приложении (Профиль → Удалить аккаунт) или по инструкции на странице «Удаление аккаунта».',
            'Доступ к геолокации, камере, фото и уведомлениям можно отключить в настройках телефона — приложение продолжит работать.',
            `Узнать, какие данные о вас хранятся, или исправить их: ${contact('ru')}.`,
          ],
        },
        {
          h: 'Дети',
          p: ['Taomly не предназначен для детей младше 16 лет. Поварам должно быть не меньше 18 лет.'],
        },
        {
          h: 'Изменения',
          p: ['О существенных изменениях политики мы сообщим в приложении заранее.'],
        },
      ],
    },
    uz: {
      title: 'Maxfiylik siyosati',
      sections: [
        {
          h: 'Biz kimmiz',
          p: [
            `Taomly — O‘zbekistondagi uy oshpazlari qo‘shnilariga uy taomlarini sotadigan maydoncha. Xizmatni ${O.name}, ${O.address} («biz») boshqaradi. Aloqa: ${contact('uz')}.`,
          ],
        },
        {
          h: 'Qanday ma’lumot yig‘amiz',
          p: [
            'Telefon raqamingiz (SMS kod orqali kirish uchun), ismingiz va, agar qo‘shsangiz, profil rasmi.',
            'Yetkazish manzillari va faqat ruxsat bersangiz — joylashuvingiz (yaqin oshpazlarni ko‘rsatish va manzilni to‘ldirish uchun).',
            'Buyurtmalaringiz, oshpaz yoki xaridor bilan chat xabarlari, sharhlar va ularning rasmlari.',
            'Agar taom sotsangiz: oshxona nomi va manzili, oshxona va taom rasmlari, hujjat rasmi (oshpazni tekshirish uchun), ish jadvali va daromad.',
            'Texnik ma’lumot: push-bildirishnoma tokeni, xatolik hisobotlari va anonim foydalanish statistikasi (telefon raqami va xabarlarsiz).',
          ],
        },
        {
          h: 'Nima uchun',
          p: [
            'Xizmat ishlashi uchun: kirish, yaqin taomlarni ko‘rsatish, buyurtma berish va yetkazish, chat, bildirishnomalar, oshpazlarga to‘lov.',
            'Xavfsizlik uchun: oshpazlarni tekshirish, shikoyat va nizolarni ko‘rib chiqish, firibgarlikka qarshi kurash.',
            'Qonun talablari uchun, masalan soliq hisobi uchun buyurtma va to‘lov yozuvlarini saqlash.',
          ],
        },
        {
          h: 'Ma’lumotni kim ko‘radi',
          p: [
            'Oshpaz ismingiz, telefoningiz, yetkazish manzilingiz va izohingizni faqat sizning buyurtmangiz bo‘yicha ko‘radi. Oshpaz buyurtmani qabul qilgach, siz uning olib ketish manzilini ko‘rasiz.',
            'Boshqa foydalanuvchilar sharhlaringiz yonida ismingiz va familiyangizning birinchi harfini ko‘radi.',
            'Biz uchun ishlaydigan xizmatlar: Supabase (ma’lumotlar bazasi va fayllar), Eskiz (SMS kodlar), Expo (push-bildirishnomalar), Sentry (xatolik hisobotlari), PostHog (statistika) va onlayn to‘lov paydo bo‘lganda Click va Payme. Ular ma’lumotdan faqat bizga xizmat ko‘rsatish uchun foydalanadi.',
            'Biz ma’lumotlaringizni sotmaymiz va reklama ko‘rsatmaymiz.',
          ],
        },
        {
          h: 'Qayerda saqlanadi',
          p: [`Ma’lumotlar ${O.dataLocation.uz}da saqlanadi. Barcha ulanishlar shifrlangan (HTTPS). Hujjat rasmlari faqat administratorlar ochadigan yopiq xotirada saqlanadi.`],
        },
        {
          h: 'Qancha muddat',
          p: [
            'Hisobingiz mavjud ekan. Hisobni o‘chirsangiz, ismingiz, telefoningiz, rasmlar, manzillar, xabarlar va sharhlar o‘chiriladi.',
            'Bajarilgan buyurtma va to‘lov yozuvlari ism va aloqa ma’lumotlarisiz qonun talab qilgan muddat (odatda 5 yilgacha) saqlanadi.',
          ],
        },
        {
          h: 'Sizning huquqlaringiz',
          p: [
            'Ism, rasm, manzillar va tilni ilovada istalgan vaqtda o‘zgartirishingiz mumkin.',
            'Hisobni ilovada (Profil → Hisobni o‘chirish) yoki «Hisobni o‘chirish» sahifasidagi ko‘rsatma bo‘yicha o‘chirishingiz mumkin.',
            'Joylashuv, kamera, rasmlar va bildirishnomalarni telefon sozlamalarida o‘chirib qo‘yishingiz mumkin — ilova ishlashda davom etadi.',
            `Siz haqingizda qanday ma’lumot saqlanayotganini bilish yoki uni tuzatish uchun: ${contact('uz')}.`,
          ],
        },
        {
          h: 'Bolalar',
          p: ['Taomly 16 yoshgacha bo‘lgan bolalar uchun mo‘ljallanmagan. Oshpazlar kamida 18 yoshda bo‘lishi kerak.'],
        },
        {
          h: 'O‘zgarishlar',
          p: ['Siyosatdagi muhim o‘zgarishlar haqida ilovada oldindan xabar beramiz.'],
        },
      ],
    },
  },

  // ───────────────────────────── terms ─────────────────────────────
  terms: {
    en: {
      title: 'Terms of use',
      sections: [
        {
          h: 'What Taomly is',
          p: [
            `Taomly (run by ${O.name}) is a platform that connects home cooks with buyers nearby. The cook — not Taomly — prepares, sells and is responsible for the food.`,
          ],
        },
        {
          h: 'Your account',
          p: [
            'You sign in with your phone number. Keep your phone safe: whoever has it can sign in to your account.',
            'Give true information. You must be at least 16 to buy and at least 18 to sell.',
          ],
        },
        {
          h: 'For cooks',
          p: [
            'You must be approved before selling. You confirm that you may legally sell food and follow food-safety and hygiene rules.',
            'Describe dishes honestly, including allergens, portion size and price. Only accept orders you can deliver on time.',
            'Taomly keeps a commission (currently 10%) from the price of food. The delivery fee goes fully to you. For cash orders the commission is settled with you as described in the app.',
          ],
        },
        {
          h: 'For buyers',
          p: [
            'An order is a contract between you and the cook. Prices and the total are shown before you confirm.',
            'You can cancel until the cook accepts the order. Pick up or receive your order at the chosen time and pay as agreed (cash for now).',
            'If you have an allergy, ask the cook before ordering.',
          ],
        },
        {
          h: 'Reviews and behaviour',
          p: [
            'Reviews must be honest and about your own order. Do not use insults, threats, spam or personal data of others.',
            'We may hide content and block accounts that break these rules, cheat, or put others at risk.',
          ],
        },
        {
          h: 'Problems with an order',
          p: [
            'Use “Problem with this order?” on the order page. An admin will contact both sides and decide fairly, which may include a refund by the cook.',
          ],
        },
        {
          h: 'Liability',
          p: [
            'We work hard to keep Taomly running and safe but cannot promise it is always available or error-free. To the extent the law allows, we are not responsible for the quality of food made by cooks.',
          ],
        },
        {
          h: 'Law and contact',
          p: [`These terms are governed by the laws of the Republic of Uzbekistan. Questions: ${contact('en')}.`],
        },
      ],
    },
    ru: {
      title: 'Условия использования',
      sections: [
        {
          h: 'Что такое Taomly',
          p: [
            `Taomly (оператор — ${O.name}) — площадка, которая соединяет домашних поваров с покупателями рядом. Готовит, продаёт и отвечает за еду повар, а не Taomly.`,
          ],
        },
        {
          h: 'Ваш аккаунт',
          p: [
            'Вход — по номеру телефона. Берегите телефон: тот, у кого он есть, может войти в ваш аккаунт.',
            'Указывайте правдивые данные. Покупателю должно быть не меньше 16 лет, повару — не меньше 18.',
          ],
        },
        {
          h: 'Для поваров',
          p: [
            'Продавать можно после одобрения. Вы подтверждаете, что имеете право продавать еду и соблюдаете правила гигиены и безопасности.',
            'Честно описывайте блюда, включая аллергены, размер порции и цену. Принимайте только те заказы, которые успеете выполнить.',
            'Taomly удерживает комиссию (сейчас 10%) с цены еды. Плата за доставку полностью ваша. По заказам за наличные комиссия рассчитывается так, как описано в приложении.',
          ],
        },
        {
          h: 'Для покупателей',
          p: [
            'Заказ — это договор между вами и поваром. Цены и итог показываются до подтверждения.',
            'Отменить заказ можно, пока повар его не принял. Заберите или получите заказ в выбранное время и оплатите, как договорились (пока наличными).',
            'Если у вас аллергия, уточните у повара до заказа.',
          ],
        },
        {
          h: 'Отзывы и поведение',
          p: [
            'Отзывы должны быть честными и только о вашем заказе. Запрещены оскорбления, угрозы, спам и чужие персональные данные.',
            'Мы можем скрывать материалы и блокировать аккаунты за нарушение правил, обман или угрозу другим.',
          ],
        },
        {
          h: 'Проблемы с заказом',
          p: [
            'Нажмите «Проблема с заказом?» на странице заказа. Администратор свяжется с обеими сторонами и примет справедливое решение, вплоть до возврата денег поваром.',
          ],
        },
        {
          h: 'Ответственность',
          p: [
            'Мы стараемся, чтобы Taomly работал стабильно и безопасно, но не можем гарантировать отсутствие сбоев. В пределах, допустимых законом, мы не отвечаем за качество еды, приготовленной поварами.',
          ],
        },
        {
          h: 'Право и контакты',
          p: [`К этим условиям применяется законодательство Республики Узбекистан. Вопросы: ${contact('ru')}.`],
        },
      ],
    },
    uz: {
      title: 'Foydalanish shartlari',
      sections: [
        {
          h: 'Taomly nima',
          p: [
            `Taomly (operator — ${O.name}) uy oshpazlarini yaqin atrofdagi xaridorlar bilan bog‘laydigan maydoncha. Taomni Taomly emas, oshpaz tayyorlaydi, sotadi va unga javob beradi.`,
          ],
        },
        {
          h: 'Hisobingiz',
          p: [
            'Telefon raqami orqali kirasiz. Telefoningizni ehtiyot qiling: kimda u bo‘lsa, hisobingizga kira oladi.',
            'To‘g‘ri ma’lumot kiriting. Xaridor kamida 16 yoshda, oshpaz kamida 18 yoshda bo‘lishi kerak.',
          ],
        },
        {
          h: 'Oshpazlar uchun',
          p: [
            'Sotish faqat tasdiqlangandan keyin mumkin. Siz taom sotishga haqingiz borligini va gigiyena hamda xavfsizlik qoidalariga rioya qilishingizni tasdiqlaysiz.',
            'Taomlarni, jumladan allergenlar, porsiya hajmi va narxni halol yozing. Faqat o‘z vaqtida bajara oladigan buyurtmalarni qabul qiling.',
            'Taomly taom narxidan komissiya (hozir 10%) oladi. Yetkazish to‘lovi to‘liq sizniki. Naqd buyurtmalar bo‘yicha komissiya ilovada ko‘rsatilgan tartibda hisoblanadi.',
          ],
        },
        {
          h: 'Xaridorlar uchun',
          p: [
            'Buyurtma — siz va oshpaz o‘rtasidagi kelishuv. Narx va jami summa tasdiqlashdan oldin ko‘rsatiladi.',
            'Oshpaz qabul qilguncha buyurtmani bekor qilishingiz mumkin. Buyurtmani tanlangan vaqtda oling va kelishilgandek to‘lang (hozircha naqd).',
            'Allergiyangiz bo‘lsa, buyurtmadan oldin oshpazdan so‘rang.',
          ],
        },
        {
          h: 'Sharhlar va xulq',
          p: [
            'Sharhlar halol va faqat o‘z buyurtmangiz haqida bo‘lishi kerak. Haqorat, tahdid, spam va boshqalarning shaxsiy ma’lumotlari taqiqlanadi.',
            'Qoidalarni buzgan, aldagan yoki boshqalarga xavf tug‘dirgan hisoblarni bloklashimiz va kontentni yashirishimiz mumkin.',
          ],
        },
        {
          h: 'Buyurtmadagi muammolar',
          p: [
            'Buyurtma sahifasida «Buyurtmada muammo bormi?» tugmasini bosing. Administrator ikki tomon bilan bog‘lanib, adolatli qaror qabul qiladi (oshpaz pulni qaytarishi ham mumkin).',
          ],
        },
        {
          h: 'Javobgarlik',
          p: [
            'Taomly barqaror va xavfsiz ishlashi uchun harakat qilamiz, lekin uzilishlar bo‘lmasligini kafolatlay olmaymiz. Qonun ruxsat bergan doirada oshpazlar tayyorlagan taom sifati uchun javob bermaymiz.',
          ],
        },
        {
          h: 'Qonun va aloqa',
          p: [`Ushbu shartlarga O‘zbekiston Respublikasi qonunchiligi qo‘llaniladi. Savollar: ${contact('uz')}.`],
        },
      ],
    },
  },

  // ───────────────────────────── account deletion ─────────────────────────────
  'delete-account': {
    en: {
      title: 'Delete your Taomly account',
      sections: [
        {
          h: 'In the app (fastest)',
          p: [
            '1. Open Taomly and sign in.',
            '2. Go to Profile → Delete account.',
            '3. Type the confirmation word shown on the screen and confirm. Your account is deleted right away.',
            'If you have orders that are still in progress, finish or cancel them first.',
          ],
        },
        {
          h: 'Without the app',
          p: [
            `Write to ${contact('en')} from any address and include the phone number of your account. We will confirm by SMS and delete the account within 7 days.`,
          ],
        },
        {
          h: 'What is deleted',
          p: [
            'Your name, phone number, profile photo, addresses, chat messages, reviews and photos, favourites and notification tokens. For cooks also kitchen photos, ID document photos and dishes.',
            'Records of completed orders and payments stay without your name or contact details for as long as tax law requires (usually up to 5 years). Cooks with money still to be paid out are deleted after the final payout.',
          ],
        },
      ],
    },
    ru: {
      title: 'Удаление аккаунта Taomly',
      sections: [
        {
          h: 'В приложении (быстрее всего)',
          p: [
            '1. Откройте Taomly и войдите.',
            '2. Перейдите в Профиль → Удалить аккаунт.',
            '3. Введите слово подтверждения с экрана и подтвердите. Аккаунт удаляется сразу.',
            'Если есть незавершённые заказы, сначала завершите или отмените их.',
          ],
        },
        {
          h: 'Без приложения',
          p: [
            `Напишите на ${contact('ru')} и укажите номер телефона аккаунта. Мы подтвердим запрос по SMS и удалим аккаунт в течение 7 дней.`,
          ],
        },
        {
          h: 'Что удаляется',
          p: [
            'Имя, номер телефона, фото профиля, адреса, сообщения, отзывы и фото, избранное и токены уведомлений. У поваров также фото кухни, фото документов и блюда.',
            'Записи о выполненных заказах и платежах остаются без имени и контактов столько, сколько требует налоговое законодательство (обычно до 5 лет). Аккаунты поваров с невыплаченными деньгами удаляются после последней выплаты.',
          ],
        },
      ],
    },
    uz: {
      title: 'Taomly hisobini o‘chirish',
      sections: [
        {
          h: 'Ilovada (eng tezi)',
          p: [
            '1. Taomly ilovasini oching va kiring.',
            '2. Profil → Hisobni o‘chirish bo‘limiga o‘ting.',
            '3. Ekranda ko‘rsatilgan tasdiqlash so‘zini yozing va tasdiqlang. Hisob darhol o‘chiriladi.',
            'Tugallanmagan buyurtmalar bo‘lsa, avval ularni yakunlang yoki bekor qiling.',
          ],
        },
        {
          h: 'Ilovasiz',
          p: [
            `${contact('uz')} manziliga yozing va hisobingiz telefon raqamini ko‘rsating. So‘rovni SMS orqali tasdiqlab, hisobni 7 kun ichida o‘chiramiz.`,
          ],
        },
        {
          h: 'Nima o‘chiriladi',
          p: [
            'Ism, telefon raqami, profil rasmi, manzillar, xabarlar, sharhlar va rasmlar, sevimlilar va bildirishnoma tokenlari. Oshpazlarda oshxona rasmlari, hujjat rasmlari va taomlar ham.',
            'Bajarilgan buyurtma va to‘lov yozuvlari ism va aloqa ma’lumotlarisiz soliq qonuni talab qilgan muddat (odatda 5 yilgacha) saqlanadi. To‘lanmagan puli bor oshpazlar hisobi oxirgi to‘lovdan keyin o‘chiriladi.',
          ],
        },
      ],
    },
  },
};
