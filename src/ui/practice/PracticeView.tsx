import { useState } from "react";
import { PRACTICE } from "../../curriculum/practice";
import type { Services } from "../../services";
import { ExerciseRunner } from "./ExerciseRunner";

export function PracticeView({ services }: { services: Services }) {
  const [id, setId] = useState<string | null>(null);
  const exercise = PRACTICE.find((e) => e.id === id);

  if (exercise) {
    return (
      <>
        <button className="back" onClick={() => setId(null)}>All exercises</button>
        <ExerciseRunner key={exercise.id} exercise={exercise} services={services} stage={2} />
      </>
    );
  }

  return (
    <ul className="rows">
      {PRACTICE.map((e) => (
        <li key={e.id}>
          <button className="row" onClick={() => setId(e.id)}>
            <span className="row-title">{e.title}</span>
            <span className="row-meta">{e.instruction}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
