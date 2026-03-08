import * as React from "react"
import { CalendarIcon } from "lucide-react"
import { CalendarDate, parseDate as parseISODate, getLocalTimeZone, today } from "@internationalized/date"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar-rac"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"

interface HebrewDatePickerProps {
  value?: string // ISO date string: "2025-03-15"
  onChange?: (value: string) => void
  placeholder?: string
  className?: string
  disabled?: boolean
}

function formatDateHebrew(dateStr: string | undefined): string {
  if (!dateStr) return ""
  const d = new Date(dateStr + "T00:00:00")
  return d.toLocaleDateString("he-IL", { day: "numeric", month: "long", year: "numeric" })
}

function toCalendarDate(isoStr: string): CalendarDate | undefined {
  if (!isoStr) return undefined
  try {
    return parseISODate(isoStr)
  } catch {
    return undefined
  }
}

function fromCalendarDate(cd: CalendarDate): string {
  const m = String(cd.month).padStart(2, "0")
  const d = String(cd.day).padStart(2, "0")
  return `${cd.year}-${m}-${d}`
}

export function HebrewDatePicker({
  value,
  onChange,
  placeholder = "בחר תאריך",
  className,
  disabled = false,
}: HebrewDatePickerProps) {
  const [open, setOpen] = React.useState(false)

  const calendarValue = value ? toCalendarDate(value) : undefined

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className={cn(
            "justify-between text-right font-normal h-8 text-xs",
            !value && "text-muted-foreground",
            className,
          )}
        >
          <span className="truncate">{value ? formatDateHebrew(value) : placeholder}</span>
          <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-3 pointer-events-auto" align="start">
        <Calendar
          value={calendarValue}
          onChange={(date) => {
            if (date) {
              onChange?.(fromCalendarDate(date as CalendarDate))
              setOpen(false)
            }
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
