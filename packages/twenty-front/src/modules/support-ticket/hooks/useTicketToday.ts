import { format } from 'date-fns';
import { useEffect, useState } from 'react';

const localDate = () => format(new Date(), 'yyyy-MM-dd');

export const useTicketToday = () => {
  const [today, setToday] = useState(localDate);

  useEffect(() => {
    const timer = setInterval(() => setToday(localDate()), 30_000);
    return () => clearInterval(timer);
  }, []);

  return today;
};
