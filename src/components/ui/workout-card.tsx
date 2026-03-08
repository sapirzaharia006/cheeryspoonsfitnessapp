import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Clock, Dumbbell } from "lucide-react";

export interface Exercise {
  iconSrc?: string;
  name: string;
  detail: string;
}

export interface WorkoutCardProps {
  date: string;
  wodTitle?: string;
  sessionTitle: string;
  sessionDuration?: number;
  exercises: Exercise[];
  className?: string;
}

const listVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring" as const,
      stiffness: 100,
      damping: 12,
    },
  },
};

export const WorkoutCard = React.forwardRef<
  HTMLDivElement,
  WorkoutCardProps
>(
  (
    {
      date,
      wodTitle = "WOD",
      sessionTitle,
      sessionDuration,
      exercises,
      className,
    },
    ref
  ) => {
    return (
      <div ref={ref} className={cn("w-full max-w-md mx-auto", className)}>
        {/* Header section */}
        <div className="flex items-center justify-between mb-3 px-1">
          <p className="text-sm font-medium text-muted-foreground">{date}</p>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary uppercase tracking-wide">
            {wodTitle}
          </span>
        </div>

        {/* Main content card */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          {/* Session header */}
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-foreground">
              {sessionTitle}
            </h3>
            {sessionDuration && (
              <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                {sessionDuration} min
              </div>
            )}
          </div>

          {/* Animated exercise list */}
          <motion.ul
            className="space-y-3"
            variants={listVariants}
            initial="hidden"
            animate="visible"
          >
            {exercises.map((exercise, index) => (
              <motion.li
                key={index}
                variants={itemVariants}
                className="flex items-center gap-3 rounded-xl bg-secondary/50 p-3"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  {exercise.iconSrc ? (
                    <img
                      src={exercise.iconSrc}
                      alt={exercise.name}
                      className="h-6 w-6 object-contain"
                    />
                  ) : (
                    <Dumbbell className="h-5 w-5 text-primary" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {exercise.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {exercise.detail}
                  </p>
                </div>
              </motion.li>
            ))}
          </motion.ul>
        </div>
      </div>
    );
  }
);

WorkoutCard.displayName = "WorkoutCard";
