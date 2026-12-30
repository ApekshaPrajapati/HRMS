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

## Deploy the web app and API on Render

Render hosts the API and browser version of this Expo app as two services. Render can host the exported web app and backend. It does not create installable Android or iOS app builds.

### 1. Put the project in a Git repository

Push the project to GitHub or another Git provider connected to Render. Keep `server/.env` and any root `.env` file out of Git. Put production credentials in the Render service Environment settings.

### 2. Set up MongoDB Atlas

Create a MongoDB Atlas database and database user, then copy its driver connection URI. Add the outbound IP ranges shown for the Render API service to Atlas Network Access. The local `127.0.0.1` URI used for development will not work from Render.

### 3. Deploy the API as a Render Web Service

Create a **Web Service** from the repository. Set root directory to `server`, build command to `npm install`, and start command to `npm start`. Add these environment variables in Render:

| Name | Value |
| --- | --- |
| `MONGODB_URI` | Your MongoDB Atlas connection URI |
| `JWT_SECRET` | A long, random secret value |
| `JWT_EXPIRES_IN` | `7d` |
| `CORS_ORIGIN` | The exact static site origin, such as `https://peopleflow-web.onrender.com` |

Render provides `PORT` automatically. The API already listens on that port and binds to `0.0.0.0`. Set the service health check path to `/health`. After deploy, note the API URL, such as `https://peopleflow-api.onrender.com`.

To create an administrator account, add `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` to the API environment. Run `npm run seed:admin` from the `server` directory with those values available. Public registration always creates an employee account.

### 4. Deploy the Expo web app as a Render Static Site

Create a **Static Site** from the same repository. Leave root directory blank. Set build command to `npm install && npm run build:web`, and publish directory to `dist`. Add this build environment variable:

| Name | Value |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | The API URL with `/api`, such as `https://peopleflow-api.onrender.com/api` |

Expo inserts this value into the web bundle during its build. It is public, so never put passwords or JWT secrets in it. Deploy the API first, then set `EXPO_PUBLIC_API_URL` and `CORS_ORIGIN` to the corresponding service URLs.

### 5. Check the deployment

Open `https://peopleflow-api.onrender.com/health` and confirm it returns a JSON status. Then open the static site and try employee registration. If the browser reports CORS, make sure `CORS_ORIGIN` exactly matches the static site's origin, including `https://` and without a trailing slash, then redeploy the API. If the API reports a MongoDB connection error, check `MONGODB_URI`, Atlas credentials, and Atlas Network Access.

## Notes

- Locally, Expo uses the fallback API URL `http://localhost:5001/api`. Set `EXPO_PUBLIC_API_URL` in a root `.env` file to override it. Android emulators use `http://10.0.2.2:5001/api`. For Expo Go on a physical device, use the development computer's LAN IP address.
- The demo profile is a frontend preview and does not authenticate with MongoDB.
- This starter does not include production deployment configuration, password reset, push notifications, or geolocation. Add these based on your organization’s policies before production use.
