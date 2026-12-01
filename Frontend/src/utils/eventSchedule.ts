const tehranTimeZone = "Asia/Tehran";
const contestDay = "2026-12-11";
const contestHours = 5;
const registrationDeadline = "2026-12-09";

export const contestStart = new Date(`${contestDay}T08:00:00+03:30`);

const persianDate = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: tehranTimeZone,
});
const tehranCalendarDate = new Intl.DateTimeFormat("sv-SE", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: tehranTimeZone,
});
const contestStartTime = new Intl.DateTimeFormat("fa-IR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: tehranTimeZone,
}).format(contestStart);
const formatDate = (date: string) => persianDate.format(new Date(date));

export const registrationDeadlineLabel = formatDate(registrationDeadline);

export const eventSchedule = [
  {
    day: "2026-11-26",
    lastDay: "2026-11-27",
    date: "۵ تا ۶ آذر ۱۴۰۵",
    title: "بوت کمپ",
    description: "کارگاه‌های آموزشی آمادگی برای مسابقه",
  },
  {
    day: "2026-12-01",
    lastDay: registrationDeadline,
    date: formatDate("2026-12-01"),
    title: "شروع ثبت‌نام مسابقه",
    description: "شروع فرآیند ثبت‌نام برای مسابقه اصلی",
  },
  {
    day: registrationDeadline,
    date: registrationDeadlineLabel,
    title: "پایان مهلت ثبت‌نام",
    description: "آخرین فرصت برای ثبت‌نام در مسابقه",
  },
  {
    day: "2026-12-09",
    date: formatDate("2026-12-09"),
    title: "اعلام لیست نهایی تیم‌ها",
    markerRole: "old",
    description: "اعلام اسامی تیم‌های واجد شرایط برای شرکت در مسابقه",
  },
  {
    day: contestDay,
    date: formatDate(contestDay),
    title: "روز برگزاری مسابقه",
    markerRole: "king",
    startsAt: contestStart.getTime(),
    endsAt: contestStart.getTime() + contestHours * 60 * 60 * 1000,
    description: `شروع مسابقه ساعت ${contestStartTime} به وقت تهران در دانشگاه علم و صنعت، به مدت ${contestHours.toLocaleString("fa-IR")} ساعت`,
  },
  {
    day: contestDay,
    date: formatDate(contestDay),
    title: "مراسم اختتامیه و اهدای جوایز",
    markerRole: "egg",
    description: "مراسم اختتامیه و اهدای جوایز به تیم‌های برتر",
  },
] as const;

export const getTehranCalendarDate = (date: Date) => tehranCalendarDate.format(date);
