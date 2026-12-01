import { useEffect, useState } from "react";
import { eventSchedule, getTehranCalendarDate } from "@/utils/eventSchedule";
import { getTimelineMarker } from "./timelineMarkers";

const badges = {
  done: { label: "تکمیل شده", className: "badge-success" },
  active: { label: "در جریان", className: "badge-warning" },
  upcoming: { label: "پیش رو", className: "badge-neutral" },
};

function getStatus(event: (typeof eventSchedule)[number], now: number, today: string) {
  if ("startsAt" in event) {
    if (now < event.startsAt) return "upcoming";
    return now >= event.endsAt ? "done" : "active";
  }

  const lastDay = "lastDay" in event ? event.lastDay : event.day;
  if (today > lastDay) return "done";
  return today >= event.day ? "active" : "upcoming";
}

const TimelineSection = () => {
  const [now, setNow] = useState(Date.now);
  const today = getTehranCalendarDate(new Date(now));

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="section" id="timeline" aria-labelledby="timeline-title">
      <div className="container">
        <div className="section-head">
          <h2 className="section-title" id="timeline-title">
            برنامه زمانی مسابقه
          </h2>
          <p className="section-desc">
            از ثبت‌نام تا برگزاری مسابقه و مراسم اختتامیه
          </p>
        </div>
        <ol className="timeline">
          {eventSchedule.map((event) => {
            const status = getStatus(event, now, today);
            const isDateOnly = !("lastDay" in event) && !("startsAt" in event);
            const markerRole = "markerRole" in event ? event.markerRole : undefined;
            const badge = badges[status];

            return (
              <li className={`timeline-item is-${status}`} key={event.title}>
                <img
                  className="timeline-marker"
                  src={getTimelineMarker(status, markerRole)}
                  alt=""
                  width={48}
                  height={48}
                  loading="lazy"
                />
                <div className="timeline-body">
                  <div className="timeline-meta">
                    <span className="timeline-date">{event.date}</span>
                    <span className={`badge ${badge.className}`}>
                      <span className="dot" aria-hidden="true" />
                      {status === "active" && isDateOnly ? "امروز" : badge.label}
                    </span>
                  </div>
                  <h3 className="timeline-title">{event.title}</h3>
                  <p className="timeline-desc">{event.description}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
};

export default TimelineSection;
