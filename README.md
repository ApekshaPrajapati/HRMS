# PeopleFlow HRMS

A React Native (Expo) human resource management app with employee and administrator experiences, backed by an Express API and MongoDB.

## Included

- Employee registration and sign-in with JWT authentication
- Employee profile viewing and editing
- Daily check-in and check-out, attendance history API, and weekly dashboard summary
- Leave requests with administrator approval or decline
- Role-aware employee and administrator dashboards and team directory
- Responsive mobile layouts, loading states, empty states, and a local demo preview
- Express API with request validation, password hashing, role checks, rate limiting, and security headers

## Requirements

- Node.js 18 or newer
- MongoDB running locally or a MongoDB Atlas connection string
- Expo Go for device testing, or an Android/iOS simulator

## Start the API

```powershell
cd server
Copy-Item .env.example .env
npm install
```

Edit `server/.env` and set a private `JWT_SECRET`, your MongoDB connection, and the admin credentials. Then create the administrator and start the API.

```powershell
npm run seed:admin
npm run dev
```

The API listens on port 5001. Check `http://localhost:5001/health` for a health response.

Register employee accounts in the app. Admin accounts are created with `npm run seed:admin`, so public registration cannot grant administrator access.

## Start the mobile app

In another terminal at the project root:

```powershell
npm install
npm start
```

The app currently uses `http://localhost:5001/api` for its API base URL in `App.js`. Android emulators should use `http://10.0.2.2:5001/api`. For Expo Go on a physical device, replace `localhost` with the development computer's LAN IP address. The phone and computer need to be on the same network.

The sign-in screen has an **Explore the app with a demo profile** option for previewing the mobile UI without an API connection. Demo content is illustrative. Authentication, attendance, leave, and profile changes require the API.

## API routes

All routes are prefixed with `/api`. Routes other than registration, login, and `/health` require `Authorization: Bearer <token>`.

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Create an employee account |
| POST | `/auth/login` | Public | Sign in |
| GET | `/employees/me` | Signed in | Read current employee profile |
| PATCH | `/employees/me` | Signed in | Update name and phone |
| GET | `/employees` | Admin | List employee directory |
| GET | `/attendance/today` | Signed in | Get today's attendance |
| POST | `/attendance/check-in` | Signed in | Check in |
| POST | `/attendance/check-out` | Signed in | Check out |
| GET | `/attendance` | Signed in | Get own history, or an employee's history for admins with `?employee=<id>` |
| GET | `/leaves` | Signed in | List own requests, or all requests for admins |
| POST | `/leaves` | Signed in | Submit leave request |
| PATCH | `/leaves/:id/status` | Admin | Approve or reject a pending request |
| GET | `/dashboard` | Signed in | Get role-specific dashboard metrics |

## Notes

- The mobile API URL is a constant near the top of `App.js`. Set it to a reachable development or deployed API URL before testing on a physical phone.
- The demo profile is a frontend preview and does not authenticate with MongoDB.
- This starter does not include production deployment configuration, password reset, push notifications, or geolocation. Add these based on your organization’s policies before production use.
