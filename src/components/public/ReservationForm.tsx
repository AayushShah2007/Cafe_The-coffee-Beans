'use client';

import {useState, type ComponentProps} from 'react';
import {Controller, useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {CalendarDays, CheckCircle2, Clock, Users} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TextArea} from '@astryxdesign/core/TextArea';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Selector} from '@astryxdesign/core/Selector';
import {reservationSchema, type ReservationInput} from '@/lib/validation';
import {createReservation, type PublicFormState} from '@/app/actions/public';
import {toLocalISODate} from '@/lib/utils';

const timeOptions = Array.from({length: 26}, (_, i) => {
  const total = 11 * 60 + i * 30;
  const h24 = Math.floor(total / 60) % 24;
  const m = total % 60;
  const label = `${h24 % 12 === 0 ? 12 : h24 % 12}:${String(m).padStart(2, '0')} ${h24 >= 12 ? 'PM' : 'AM'}`;
  return {value: `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`, label};
});

const guestOptions = Array.from({length: 20}, (_, i) => {
  const n = i + 1;
  return {value: String(n), label: n === 1 ? '1 guest' : `${n} guests`};
});

export function ReservationForm() {
  const today = toLocalISODate();
  const maxDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 90);
    return toLocalISODate(d);
  })();
  const [result, setResult] = useState<PublicFormState | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: {isSubmitting},
  } = useForm<ReservationInput>({
    resolver: zodResolver(reservationSchema) as never,
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      reservation_date: today,
      reservation_time: '19:00',
      guest_count: 2,
      special_request: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setResult(null);
    const res = await createReservation(values);
    setResult(res);
    if (res.ok) {
      reset({
        name: '',
        phone: '',
        email: '',
        reservation_date: today,
        reservation_time: '19:00',
        guest_count: 2,
        special_request: '',
      });
    }
  });

  if (result?.ok) {
    return (
      <div className="form-panel" role="status">
        <CheckCircle2 size={36} color="#37713d" />
        <h2 style={{fontFamily: 'var(--cb-display)', fontSize: 28, letterSpacing: '-0.03em', margin: '14px 0 8px'}}>
          Request received.
        </h2>
        <p style={{color: 'var(--cb-muted)', marginTop: 0}}>{result.message}</p>
        <div className="placeholder-note" style={{marginTop: 16}}>
          <Clock size={16} style={{flexShrink: 0, marginTop: 2}} />
          <span>
            Need a quick answer? Call <a href="tel:+919309217938" style={{fontWeight: 700}}>+91 93092 17938</a>. The café
            is open daily, 11 AM to 12 AM.
          </span>
        </div>
        <div style={{marginTop: 18}}>
          <Button label="Make another request" variant="secondary" onClick={() => setResult(null)} />
        </div>
      </div>
    );
  }

  return (
    <form className="form-panel" onSubmit={onSubmit} noValidate>
      <div className="flex items-center gap-2" style={{marginBottom: 6}}>
        <CalendarDays size={17} color="var(--cb-orange-deep)" />
        <span className="eyebrow" style={{margin: 0}}>Table request</span>
      </div>
      <h2 style={{fontFamily: 'var(--cb-display)', fontSize: 28, letterSpacing: '-0.03em', margin: '0 0 6px'}}>
        Reserve your table.
      </h2>
      <p style={{color: 'var(--cb-muted)', fontSize: 14, marginTop: 0, marginBottom: 20}}>
        Send a request and the café team will approve or decline it. A request is not a confirmed booking until
        the team contacts you.
      </p>

      {result && !result.ok ? (
        <p className="form-error" role="alert" style={{marginBottom: 16}}>
          {result.error}
        </p>
      ) : null}

      <div className="form-grid">
        <Controller
          control={control}
          name="name"
          render={({field, fieldState}) => (
            <TextInput
              label="Full name"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isRequired
              placeholder="Your name"
              autoComplete="name"
              status={fieldState.error ? {type: 'error', message: fieldState.error.message} : undefined}
            />
          )}
        />
        <Controller
          control={control}
          name="phone"
          render={({field, fieldState}) => (
            <TextInput
              label="Phone number"
              type="tel"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isRequired
              placeholder="+91 98XXX XXXXX"
              autoComplete="tel"
              status={fieldState.error ? {type: 'error', message: fieldState.error.message} : undefined}
            />
          )}
        />
        <Controller
          control={control}
          name="email"
          render={({field, fieldState}) => (
            <TextInput
              label="Email"
              type="email"
              value={field.value ?? ''}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isOptional
              placeholder="you@example.com"
              autoComplete="email"
              status={fieldState.error ? {type: 'error', message: fieldState.error.message} : undefined}
            />
          )}
        />
        <Controller
          control={control}
          name="guest_count"
          render={({field, fieldState}) => (
            <Selector
              label="Guests"
              options={guestOptions}
              value={String(field.value)}
              onChange={(v) => field.onChange(v ? Number(v) : 1)}
              isRequired
              width="100%"
              status={fieldState.error ? {type: 'error', message: fieldState.error.message} : undefined}
            />
          )}
        />
        <Controller
          control={control}
          name="reservation_date"
          render={({field, fieldState}) => (
            <DateInput
              label="Date"
              value={(field.value || undefined) as ComponentProps<typeof DateInput>['value']}
              onChange={(v) => field.onChange(v ?? '')}
              min={today as ComponentProps<typeof DateInput>['min']}
              max={maxDate as ComponentProps<typeof DateInput>['max']}
              isRequired
              width="100%"
              status={fieldState.error ? {type: 'error', message: fieldState.error.message} : undefined}
            />
          )}
        />
        <Controller
          control={control}
          name="reservation_time"
          render={({field, fieldState}) => (
            <Selector
              label="Time"
              options={timeOptions}
              value={field.value}
              onChange={(v) => field.onChange(v ?? '19:00')}
              isRequired
              width="100%"
              hasSearch
              status={fieldState.error ? {type: 'error', message: fieldState.error.message} : undefined}
            />
          )}
        />
        <div className="span-2">
          <Controller
            control={control}
            name="special_request"
            render={({field, fieldState}) => (
              <TextArea
                label="Special request"
                value={field.value ?? ''}
                onChange={field.onChange}
                onBlur={field.onBlur}
                isOptional
                rows={3}
                maxLength={500}
                placeholder="Birthday, high chair, quiet corner, accessibility needs…"
                status={fieldState.error ? {type: 'error', message: fieldState.error.message} : undefined}
              />
            )}
          />
        </div>
      </div>

      <div className="form-actions">
        <p className="form-note" style={{margin: 0, maxWidth: '46ch'}}>
          <Users size={13} style={{display: 'inline', marginRight: 5, verticalAlign: -2}} />
          For groups over 20, please call the café directly. Your details are used only to manage this request.
        </p>
        <Button
          label={isSubmitting ? 'Sending request…' : 'Send table request'}
          type="submit"
          variant="primary"
          size="lg"
          className="cb-btn"
          isLoading={isSubmitting}
        />
      </div>
    </form>
  );
}
