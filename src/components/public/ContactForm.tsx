'use client';

import {useState} from 'react';
import {Controller, useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {CheckCircle2, MessageSquareText} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TextArea} from '@astryxdesign/core/TextArea';
import {contactSchema, type ContactInput} from '@/lib/validation';
import {sendContactMessage, type PublicFormState} from '@/app/actions/public';

export function ContactForm() {
  const [result, setResult] = useState<PublicFormState | null>(null);
  const {
    control,
    handleSubmit,
    reset,
    formState: {isSubmitting},
  } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema) as never,
    defaultValues: {name: '', email: '', phone: '', message: ''},
  });

  const onSubmit = handleSubmit(async (values) => {
    setResult(null);
    const res = await sendContactMessage(values);
    setResult(res);
    if (res.ok) reset({name: '', email: '', phone: '', message: ''});
  });

  if (result?.ok) {
    return (
      <div className="form-panel" role="status">
        <CheckCircle2 size={36} color="#37713d" />
        <h2 style={{fontFamily: 'var(--cb-display)', fontSize: 27, letterSpacing: '-0.03em', margin: '14px 0 8px'}}>
          Message sent.
        </h2>
        <p style={{color: 'var(--cb-muted)', marginTop: 0}}>{result.message}</p>
        <div style={{marginTop: 18}}>
          <Button label="Write another message" variant="secondary" onClick={() => setResult(null)} />
        </div>
      </div>
    );
  }

  return (
    <form className="form-panel" onSubmit={onSubmit} noValidate>
      <div className="flex items-center gap-2" style={{marginBottom: 6}}>
        <MessageSquareText size={17} color="var(--cb-orange-deep)" />
        <span className="eyebrow" style={{margin: 0}}>Send a message</span>
      </div>
      <h2 style={{fontFamily: 'var(--cb-display)', fontSize: 28, letterSpacing: '-0.03em', margin: '0 0 18px'}}>
        Say hello.
      </h2>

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
              label="Your name"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isRequired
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
              label="Phone"
              type="tel"
              value={field.value ?? ''}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isOptional
              autoComplete="tel"
              status={fieldState.error ? {type: 'error', message: fieldState.error.message} : undefined}
            />
          )}
        />
        <div className="span-2">
          <Controller
            control={control}
            name="email"
            render={({field, fieldState}) => (
              <TextInput
                label="Email"
                type="email"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                isRequired
                autoComplete="email"
                status={fieldState.error ? {type: 'error', message: fieldState.error.message} : undefined}
              />
            )}
          />
        </div>
        <div className="span-2">
          <Controller
            control={control}
            name="message"
            render={({field, fieldState}) => (
              <TextArea
                label="How can we help?"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                isRequired
                rows={5}
                maxLength={2000}
                placeholder="Large group booking, feedback, collaboration, lost item…"
                status={fieldState.error ? {type: 'error', message: fieldState.error.message} : undefined}
              />
            )}
          />
        </div>
      </div>

      <div className="form-actions">
        <p className="form-note" style={{margin: 0}}>
          We usually reply within one working day.
        </p>
        <Button
          label={isSubmitting ? 'Sending…' : 'Send message'}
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
