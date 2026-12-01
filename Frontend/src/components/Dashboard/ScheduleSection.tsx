import { eventSchedule } from "@/utils/eventSchedule";
import { Calendar } from "lucide-react";

const ScheduleSection = () => {
  return (
    <section className="card stack">
      <div className="row">
        <span className="stat-icon is-yellow" aria-hidden="true">
          <Calendar className="icon" />
        </span>
        <h2 className="card-title">برنامه زمانی مسابقات</h2>
      </div>
      <ol className="list">
        {eventSchedule.map(({ title, date, description }) => (
          <li className="list-row" key={title}>
            <div className="list-main">
              <h3 className="list-title">{title}</h3>
              <p className="list-meta">{date}</p>
              <p>{description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};

export default ScheduleSection;
