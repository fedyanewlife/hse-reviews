import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { MODERATION_PATH } from '../../routes';
import { ApiError } from '../../shared/api/client';
import { isDemoCatalog } from '../catalog/catalogRepository';
import { staffAuthApi } from './staffAuthApi';
import styles from './LoginPage.module.css';

function loginFailureMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Неверный логин или пароль.';
    if (error.status === 403) return 'Доступ к модерации закрыт.';
  }
  return 'Не удалось войти. Попробуйте ещё раз.';
}

export function StaffLoginForm({ id }: { id: string }) {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setFailure('');
    const username = login.trim();
    const nextLoginError = username ? '' : 'Введите логин';
    const nextPasswordError = password ? '' : 'Введите пароль';
    setLoginError(nextLoginError);
    setPasswordError(nextPasswordError);
    if (nextLoginError || nextPasswordError) return;
    if (isDemoCatalog) {
      setFailure('Вход по логину доступен в режиме API.');
      return;
    }

    setPending(true);
    try {
      await staffAuthApi.login(username, password);
      window.location.replace(MODERATION_PATH);
    } catch (error) {
      setFailure(loginFailureMessage(error));
      setPending(false);
    }
  }

  return (
    <form
      id={id}
      className={styles.staffForm}
      onSubmit={handleSubmit}
      noValidate
      aria-busy={pending}
    >
      <TextField
        label="Логин"
        name="username"
        autoComplete="username"
        value={login}
        disabled={pending}
        error={loginError}
        onChange={(value) => {
          setLogin(value);
          setLoginError('');
          setFailure('');
        }}
      />
      <TextField
        label="Пароль"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        disabled={pending}
        error={passwordError}
        onChange={(value) => {
          setPassword(value);
          setPasswordError('');
          setFailure('');
        }}
      />
      {failure && (
        <p className={styles.staffError} role="alert">
          {failure}
        </p>
      )}
      <div className={styles.staffActions}>
        <Button type="submit" variant="secondary" size="m" fullWidth disabled={pending}>
          {pending ? 'Входим…' : 'Войти'}
        </Button>
      </div>
    </form>
  );
}
