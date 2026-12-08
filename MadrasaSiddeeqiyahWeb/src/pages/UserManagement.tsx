
import React, { useCallback, useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { useNavigate } from 'react-router-dom';
import { userService } from '../services/userService';
import { authService } from '../services/authService';
import type { User, UserCreateDto } from '../types/user';
import {
  UserPlus,
  PlusCircle,
  Trash2,
  ShieldCheck,
  ArrowLeft,
  UserCheck,
  UserX,
} from 'lucide-react';

/**
 * Reads useful messages from API errors without assuming that
 * every failed request means the username already exists.
 */
const getApiErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
  if (!isAxiosError(error)) {
    return fallback;
  }

  const status = error.response?.status;
  let body: unknown = error.response?.data;

  if (typeof body === 'string') {
    const text = body.trim();

    try {
      body = JSON.parse(text) as unknown;
    } catch {
      if (text && text.length <= 300 && !text.startsWith('<')) {
        return text;
      }

      body = undefined;
    }
  }

  const data =
    body !== null &&
    typeof body === 'object' &&
    !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : undefined;

  // ASP.NET Core validation responses often contain an errors object.
  const fieldErrors = data?.errors;

  if (
    fieldErrors !== null &&
    typeof fieldErrors === 'object' &&
    !Array.isArray(fieldErrors)
  ) {
    const messages = Object.values(
      fieldErrors as Record<string, unknown>,
    )
      .flatMap((value) => (Array.isArray(value) ? value : [value]))
      .filter(
        (value): value is string =>
          typeof value === 'string' && value.trim().length > 0,
      );

    if (messages.length > 0) {
      return messages[0];
    }
  }

  // Prefer a specific message supplied by the server.
  for (const key of ['message', 'detail', 'error']) {
    const value = data?.[key];

    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }

  // Some APIs put a useful message in ProblemDetails.title.
  const title = data?.title;

  if (
    typeof title === 'string' &&
    title.trim() &&
    !/^(bad request|one or more validation errors occurred\.?)$/i.test(
      title.trim(),
    )
  ) {
    return title.trim();
  }

  if (status === 409) {
    return 'Username already exists. Please choose another username.';
  }

  if (status === 400) {
    return (
      'The server rejected the submitted details. Check the username ' +
      'and password requirements. The password must be at least ' +
      '12 characters long.'
    );
  }

  if (status === 401 || status === 403) {
    return 'You are not authorized to perform this action. Please check your administrator access.';
  }

  if (status === 429) {
    return 'Too many requests. Please wait before trying again.';
  }

  if (status !== undefined && status >= 500) {
    return 'The server encountered an error. Please try again later.';
  }

  if (status === undefined) {
    return 'Unable to reach the server. Check your connection and try again.';
  }

  return `${fallback} (HTTP ${status}).`;
};

/**
 * Log only the HTTP status rather than the complete Axios error,
 * which can contain request configuration and sensitive payloads.
 */
const logRequestFailure = (
  operation: string,
  error: unknown,
): void => {
  const status = isAxiosError(error)
    ? error.response?.status
    : undefined;

  console.error(
    operation,
    status !== undefined ? `HTTP ${status}` : 'No HTTP response',
  );
};

const UserManagement: React.FC = () => {
  const navigate = useNavigate();

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'Admin' | 'User'>('User');
  const [saving, setSaving] = useState(false);

  const currentUser = authService.getCurrentUser();

  const fetchUsers = useCallback(() => userService.getAll(), []);

  useEffect(() => {
    let active = true;

    void fetchUsers()
      .then((usersData) => {
        if (!active) return;

        setUsers(usersData);
        setError('');
      })
      .catch((err: unknown) => {
        if (!active) return;

        logRequestFailure('Unable to load user accounts.', err);
        setError('Unable to load user accounts.');
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [fetchUsers]);

  /**
   * Refresh the directory without showing a full-page loading state.
   * Return false if the refresh fails so callers can explain that
   * the requested operation may already have succeeded.
   */
  const reloadUsers = async (): Promise<boolean> => {
    try {
      const usersData = await fetchUsers();
      setUsers(usersData);
      return true;
    } catch (err: unknown) {
      logRequestFailure('Unable to refresh user accounts.', err);
      return false;
    }
  };

  const handleCreateUser = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setError('');
    setSuccess('');

    // Validate everything BEFORE sending a request to the backend.
    const normalizedUsername = username.trim();

    if (!normalizedUsername) {
      setError('Username is required.');
      return;
    }

    if (!password) {
      setError('Password is required.');
      return;
    }

    if (password.length < 12) {
      setError('Password must be at least 12 characters long.');
      return;
    }

    if (role !== 'Admin' && role !== 'User') {
      setError('Please select a valid user role.');
      return;
    }

    const payload: UserCreateDto = {
      username: normalizedUsername,
      password,
      role,
    };

    setSaving(true);

    try {
      // This is reached only after client-side validation succeeds.
      await userService.create(payload);

      // The server has confirmed creation. Clear the password.
      setUsername('');
      setPassword('');
      setRole('User');

      const refreshed = await reloadUsers();

      if (refreshed) {
        setSuccess(
          `Account "${normalizedUsername}" was created successfully.`,
        );
      } else {
        setError(
          `Account "${normalizedUsername}" was created, but the account list could not be refreshed. Refresh the page to confirm it.`,
        );
      }
    } catch (err: unknown) {
      logRequestFailure('User creation failed.', err);
      setError(
        getApiErrorMessage(
          err,
          'Failed to create user. Please check the submitted details.',
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (
    id: number,
    newRole: 'Admin' | 'User',
  ) => {
    setError('');
    setSuccess('');

    try {
      await userService.update(id, { role: newRole });

      if (await reloadUsers()) {
        setSuccess('User role updated successfully.');
      } else {
        setError(
          'The role was updated, but the account list could not be refreshed.',
        );
      }
    } catch (err: unknown) {
      logRequestFailure('User role update failed.', err);
      setError(
        getApiErrorMessage(err, 'Unable to update user role.'),
      );
    }
  };

  const handleActiveChange = async (user: User) => {
    setError('');
    setSuccess('');

    if (user.username === currentUser?.username) {
      setError('You cannot disable your own account while logged in.');
      return;
    }

    const nextIsActive = !user.isActive;

    try {
      await userService.update(user.id, {
        isActive: nextIsActive,
      });

      if (await reloadUsers()) {
        setSuccess(
          `Account "${user.username}" was ${
            nextIsActive ? 'enabled' : 'disabled'
          } successfully.`,
        );
      } else {
        setError(
          'The account status was updated, but the list could not be refreshed.',
        );
      }
    } catch (err: unknown) {
      logRequestFailure('Account status update failed.', err);
      setError(
        getApiErrorMessage(
          err,
          'Unable to update account access. Check whether at least one active administrator must remain.',
        ),
      );
    }
  };

  const handleDelete = async (
    id: number,
    usernameToDelete: string,
  ) => {
    if (usernameToDelete === currentUser?.username) {
      setError('You cannot delete your own account while logged in.');
      setSuccess('');
      return;
    }

    if (!window.confirm(`Delete account ${usernameToDelete}?`)) {
      return;
    }

    setError('');
    setSuccess('');

    try {
      await userService.delete(id);

      if (await reloadUsers()) {
        setSuccess(`Account "${usernameToDelete}" was deleted.`);
      } else {
        setError(
          'The delete request succeeded, but the account list could not be refreshed. Refresh the page to confirm.',
        );
      }
    } catch (err: unknown) {
      logRequestFailure('User deletion failed.', err);
      setError(
        getApiErrorMessage(err, 'Unable to delete user account.'),
      );
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10 md:px-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              User Management
            </h1>
            <p className="text-sm text-gray-500">
              Create and manage portal users, roles, and access control.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Admin
          </button>
        </div>

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="mb-4 rounded-3xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 rounded-3xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            {success}
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-[1.25fr_1fr]">
          <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex items-center gap-3 text-gray-700">
              <ShieldCheck className="h-6 w-6 text-primary-600" />

              <div>
                <h2 className="text-lg font-semibold">
                  Account Directory
                </h2>
                <p className="text-sm text-gray-500">
                  Review active users and assign roles.
                </p>
              </div>
            </div>

            {loading ? (
              <div className="py-20 text-center text-gray-500">
                Loading users...
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full border-separate border-spacing-y-2 text-left">
                  <thead>
                    <tr className="text-xs uppercase tracking-wide text-gray-500">
                      <th scope="col" className="px-4 py-3">
                        Username
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Role
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Created
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {users.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-10 text-center text-sm text-gray-500"
                        >
                          No user accounts found.
                        </td>
                      </tr>
                    ) : (
                      users.map((user) => {
                        const createdAt = new Date(user.createdAt);
                        const createdDate = Number.isNaN(
                          createdAt.getTime(),
                        )
                          ? '—'
                          : createdAt.toLocaleDateString();

                        const isCurrentUser =
                          user.username === currentUser?.username;

                        return (
                          <tr
                            key={user.id}
                            className="mb-2 rounded-3xl bg-slate-50 align-top shadow-sm"
                          >
                            <td className="max-w-64 break-words px-4 py-4 text-sm font-semibold text-gray-900">
                              {user.username}
                            </td>

                            <td className="px-4 py-4">
                              <select
                                aria-label={`Role for ${user.username}`}
                                value={user.role}
                                onChange={(event) =>
                                  void handleRoleChange(
                                    user.id,
                                    event.target.value as 'Admin' | 'User',
                                  )
                                }
                                disabled={isCurrentUser}
                                className="rounded-2xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-200 disabled:cursor-not-allowed disabled:bg-gray-100"
                              >
                                <option value="Admin">Admin</option>
                                <option value="User">User</option>
                              </select>
                            </td>

                            <td className="whitespace-nowrap px-4 py-4 text-sm">
                              <span
                                className={
                                  user.isActive
                                    ? 'font-semibold text-emerald-700'
                                    : 'font-semibold text-gray-500'
                                }
                              >
                                {user.isActive ? 'Active' : 'Disabled'}
                              </span>
                            </td>

                            <td className="whitespace-nowrap px-4 py-4 text-sm text-gray-500">
                              {createdDate}
                            </td>

                            <td className="px-4 py-4">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleActiveChange(user)
                                  }
                                  disabled={isCurrentUser}
                                  title={
                                    isCurrentUser
                                      ? 'You cannot disable your own account.'
                                      : user.isActive
                                        ? 'Disable account'
                                        : 'Enable account'
                                  }
                                  className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {user.isActive ? (
                                    <UserX className="h-4 w-4" />
                                  ) : (
                                    <UserCheck className="h-4 w-4" />
                                  )}
                                  {user.isActive ? 'Disable' : 'Enable'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleDelete(user.id, user.username)
                                  }
                                  disabled={isCurrentUser}
                                  title={
                                    isCurrentUser
                                      ? 'You cannot delete your own account.'
                                      : `Delete ${user.username}`
                                  }
                                  className="inline-flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Trash2 className="h-4 w-4" />
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex items-center gap-3 text-gray-700">
              <UserPlus className="h-6 w-6 text-primary-600" />

              <div>
                <h2 className="text-lg font-semibold">
                  Create New User
                </h2>
                <p className="text-sm text-gray-500">
                  Add a portal user with credentials and assign a role.
                </p>
              </div>
            </div>

            <form
              className="space-y-5"
              onSubmit={handleCreateUser}
              noValidate
            >
              <div>
                <label
                  htmlFor="new-user-username"
                  className="block text-sm font-semibold text-gray-700"
                >
                  Username
                </label>

                <input
                  id="new-user-username"
                  name="username"
                  type="text"
                  autoComplete="off"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value);
                    setError('');
                    setSuccess('');
                  }}
                  className="mt-2 w-full rounded-2xl border border-gray-200 px-4 py-3 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-200"
                  placeholder="new.user"
                  maxLength={100}
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="new-user-password"
                  className="block text-sm font-semibold text-gray-700"
                >
                  Password
                </label>

                <input
                  id="new-user-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError('');
                    setSuccess('');
                  }}
                  className="mt-2 w-full rounded-2xl border border-gray-200 px-4 py-3 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-200"
                  placeholder="Enter a secure password"
                  minLength={12}
                  required
                  aria-describedby="new-user-password-help"
                />

                <p
                  id="new-user-password-help"
                  className="mt-2 text-xs text-gray-500"
                >
                  Password must be at least 12 characters long.
                </p>
              </div>

              <div>
                <label
                  htmlFor="new-user-role"
                  className="block text-sm font-semibold text-gray-700"
                >
                  Role
                </label>

                <select
                  id="new-user-role"
                  name="role"
                  value={role}
                  onChange={(event) => {
                    setRole(event.target.value as 'Admin' | 'User');
                    setError('');
                    setSuccess('');
                  }}
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-200"
                  required
                >
                  <option value="User">User</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-gray-400"
              >
                <PlusCircle className="h-4 w-4" />
                {saving ? 'Creating...' : 'Create Account'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};

export default UserManagement;
