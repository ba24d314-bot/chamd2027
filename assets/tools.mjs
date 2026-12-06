import { matrix, reduce22, ARCANA_NAMES, ARCANA_DESC } from './matrix.mjs';

export const groups = [
  ['identity', 'Хувийн матриц'],
  ['love', 'Харилцаа ба Хос'],
  ['year2027', '2027 Зураглал'],
  ['money', 'Санхүү ба Ажил']
];

export const library = [
  {
    id: 'matrix',
    g: 'identity',
    icon: 'sparkles',
    title: 'Хувийн 22 Аркан Матриц',
    desc: 'Төрсөн огноон дээр суурилсан таны төв энерги, мөнгөний суваг ба кармын зангилаа.',
    method: 'Пифагор ба Тарогийн 22 их арканы нийлбэр тооцооллоор хувийн кодыг гаргана.',
    fields: [
      { id: 'name', label: 'Дуудах нэр (заавал биш)', type: 'text', optional: true, placeholder: 'Анужин' },
      { id: 'dob', label: 'Төрсөн огноо', type: 'date' }
    ],
    run({ dob, name }) {
      const m = matrix(dob);
      return {
        title: `${name ? name + ' · ' : ''}Төв аркан ${m.E}: ${ARCANA_NAMES[m.E]}`,
        text: ARCANA_DESC[m.E],
        next: '2027 онд та өөрийн ямар давуу талыг хамгийн түрүүнд ашиглах вэ?',
        chart: m,
        lines: [
          `Төрсөн өдрийн энерги (${m.A}): ${ARCANA_NAMES[m.A]}`,
          `Төрсөн сарын энерги (${m.B}): ${ARCANA_NAMES[m.B]}`,
          `Төрсөн оны энерги (${m.C}): ${ARCANA_NAMES[m.C]}`,
          `Мөнгөний суваг (${m.moneyNode}): ${ARCANA_NAMES[m.moneyNode]}`,
          `Хайрын суваг (${m.loveNode}): ${ARCANA_NAMES[m.loveNode]}`
        ]
      };
    }
  },
  {
    id: 'couple',
    g: 'love',
    icon: 'sparkles',
    title: 'Хосын Нийцэл 2027',
    desc: 'Хоёр хүний төрсөн огнооны огтлолцол, хамтын зорилго ба харилцааны сүүдэр тал.',
    method: 'Хоёр хүний төв арканы нийлбэрээр хамтын энергийн кодыг тооцоолно.',
    fields: [
      { id: 'name', label: 'Таны нэр', type: 'text', optional: true, placeholder: 'Анужин' },
      { id: 'dob', label: 'Таны төрсөн огноо', type: 'date' },
      { id: 'name2', label: 'Хосын нэр', type: 'text', optional: true, placeholder: 'Тэмүүлэн' },
      { id: 'dob2', label: 'Хосын төрсөн огноо', type: 'date' }
    ],
    run({ dob, dob2, name, name2 }) {
      const m1 = matrix(dob), m2 = matrix(dob2);
      const union = reduce22(m1.E + m2.E);
      const moneyPair = reduce22(m1.moneyNode + m2.moneyNode);
      return {
        title: `${name || 'Та'} + ${name2 || 'Хань'} · Хамтын аркан ${union}: ${ARCANA_NAMES[union]}`,
        text: ARCANA_DESC[union] + ' Та хоёрын харилцаа бие биедээ урам зориг, шинэ өнцөг өгөх хүчтэй.',
        next: 'Та хоёрын харилцаанд яг одоо хамгийн их дутагдаж буй яриа юу вэ?',
        chart: m1,
        lines: [
          `Таны төв аркан: ${m1.E} (${ARCANA_NAMES[m1.E]})`,
          `Хосын төв аркан: ${m2.E} (${ARCANA_NAMES[m2.E]})`,
          `Хамтын санхүүгийн код: ${moneyPair} (${ARCANA_NAMES[moneyPair]})`
        ]
      };
    }
  },
  {
    id: 'year',
    g: 'year2027',
    icon: 'book',
    title: '2027 Оны Хувийн Хэмнэл',
    desc: '2027 онд таны өмнө нээгдэх гол боломж, сорилт ба анхаарах чиглэл.',
    method: 'Төрсөн өдөр, сар болон 2027 оны тоон нийлбэрээр жилийн арканыг тодорхойлно.',
    fields: [{ id: 'dob', label: 'Төрсөн огноо', type: 'date' }],
    run({ dob }) {
      const m = matrix(dob);
      return {
        title: `2027 оны код ${m.yearCode}: ${ARCANA_NAMES[m.yearCode]}`,
        text: ARCANA_DESC[m.yearCode] + ' Энэ жил таны хувьд хуучин дадлаа шинэчилж, илүү өндөр түвшинд гарах жил болно.',
        next: '2027 оны 12-р сар гэхэд та ямар нэгэн зүйлээс бүрэн ангижирсан байхыг хүсэж байна вэ?',
        lines: [
          `Эхний хагас жил: Дотоод бэлтгэл ба суурь цэгцлэх үе`,
          `Хоёрдугаар хагас жил: Бодит үр дүн, орлого ба танигдах үе`
        ]
      };
    }
  },
  {
    id: 'saving',
    g: 'money',
    icon: 'shield',
    title: 'Санхүүгийн Суваг Шалгах',
    desc: 'Мөнгөний урсгалыг хааж буй хүчин зүйл ба орлого өсгөх хувийн түлхүүр.',
    method: 'Төрсөн он ба төв арканы огтлолцол дээрх санхүүгийн зангилааг тооцоолно.',
    fields: [{ id: 'dob', label: 'Төрсөн огноо', type: 'date' }],
    run({ dob }) {
      const m = matrix(dob);
      return {
        title: `Мөнгөний аркан ${m.moneyNode}: ${ARCANA_NAMES[m.moneyNode]}`,
        text: ARCANA_DESC[m.moneyNode] + ' Санхүүгийн урсгалаа тогтвортой байлгахын тулд орлогоо системтэй бүртгэж, өөрийн үнэ цэнийг дутуу үнэлэхгүй байх нь чухал.',
        next: 'Та сүүлийн 3 сард мөнгөтэй холбоотой ямар айдас эсвэл эргэлзээг мэдэрсэн бэ?'
      };
    }
  },
  {
    id: 'career',
    g: 'money',
    icon: 'sparkles',
    title: 'Ажил ба Дуудлагын Чиглэл',
    desc: 'Таны төрөлхийн авьяас хамгийн их үнэлэгдэх салбар ба ажлын хэв маяг.',
    method: 'Төрсөн сарын дээд ивээлийн арканаар мэргэжлийн чиг хандлагыг тодорхойлно.',
    fields: [{ id: 'dob', label: 'Төрсөн огноо', type: 'date' }],
    run({ dob }) {
      const m = matrix(dob);
      return {
        title: `Авьяасын аркан ${m.talentNode}: ${ARCANA_NAMES[m.talentNode]}`,
        text: ARCANA_DESC[m.talentNode],
        next: 'Хэрэв мөнгөний санаа зоволтгүй байсан бол та ямар ажил хийх байсан бэ?'
      };
    }
  },
  {
    id: 'week',
    g: 'year2027',
    icon: 'book',
    title: 'Өнөөдрийн Зурвас',
    desc: 'Яг одоогийн нөхцөл байдалд танд өгөх богино бөгөөд оновчтой чиглүүлэг.',
    method: '22 их арканаас санамсаргүй сонголтоор тухайн мөчийн зурвасыг буулгана.',
    fields: [],
    run() {
      const code = Math.floor(Math.random() * 22) + 1;
      return {
        title: `Өнөөдрийн аркан ${code}: ${ARCANA_NAMES[code]}`,
        text: ARCANA_DESC[code],
        next: 'Энэ зурвас таны өнөөдөр бодож байсан ямар асуудалтай холбогдож байна вэ?'
      };
    }
  }
];
