# Deploying Your Gym Management System

## 🚀 Quick Deployment Options

### Option 1: Vercel (Recommended - Free & Easy)
1. **Install Vercel CLI:**
   ```bash
   npm install -g vercel
   ```

2. **Deploy:**
   ```bash
   cd web
   vercel --prod
   ```

3. **Add environment variables** in Vercel dashboard:
   - `VITE_API_URL`: Your API URL (see below)

### Option 2: Netlify (Free & Easy)
1. **Install Netlify CLI:**
   ```bash
   npm install -g netlify-cli
   ```

2. **Deploy:**
   ```bash
   cd web
   netlify deploy --prod --dir=dist
   ```

### Option 3: GitHub Pages (Free)
1. **Install gh-pages:**
   ```bash
   cd web
   npm install --save-dev gh-pages
   ```

2. **Deploy:**
   ```bash
   npm run build
   npx gh-pages -d dist
   ```

## 🔧 Backend Deployment

### Option 1: Railway (Easy)
1. Go to [railway.app](https://railway.app)
2. Connect your GitHub repo
3. Add environment variable: `DATABASE_URL`
4. Deploy automatically

### Option 2: Render (Free tier)
1. Go to [render.com](https://render.com)
2. Create new Web Service
3. Connect GitHub repo (api folder)
4. Add environment variable: `DATABASE_URL`
5. Deploy

### Option 3: Heroku
1. **Install Heroku CLI:**
   ```bash
   # Download from https://devcenter.heroku.com/articles/heroku-cli
   ```

2. **Deploy:**
   ```bash
   cd api
   heroku create your-gym-app
   heroku config:set DATABASE_URL="your-database-url"
   git push heroku main
   ```

## 🗄️ Database Deployment

### Option 1: Railway PostgreSQL (Easy)
1. Go to [railway.app](https://railway.app)
2. Create new PostgreSQL database
3. Get connection string
4. Run migrations: `psql "connection-string" -f db/migrations/001_init.sql`

### Option 2: Supabase (Free tier)
1. Go to [supabase.com](https://supabase.com)
2. Create new project
3. Run SQL migrations in Supabase SQL editor
4. Get connection string from project settings

### Option 3: ElephantSQL (Free tier)
1. Go to [elephantsql.com](https://elephantsql.com)
2. Create free PostgreSQL instance
3. Get connection string
4. Run migrations using their web interface

## 📋 Complete Deployment Checklist

- [ ] **Database**: Deploy PostgreSQL database
- [ ] **Run Migrations**: Execute all SQL files in `db/migrations/`
- [ ] **Seed Data**: Run `db/seed/seed.sql` if needed
- [ ] **Backend API**: Deploy to Railway/Render/Heroku
- [ ] **Frontend**: Deploy to Vercel/Netlify
- [ ] **Environment Variables**:
  - Backend: `DATABASE_URL`
  - Frontend: `VITE_API_URL` (pointing to your deployed API)
- [ ] **Test**: Verify login, workouts, billing work

## 🔗 Example URLs After Deployment

- **Frontend**: `https://your-app.vercel.app` or `https://your-app.netlify.app`
- **Backend**: `https://your-api.railway.app` or `https://your-api.onrender.com`
- **Database**: Connection string from your provider

## 🆘 Need Help?

If you encounter issues:
1. Check deployment logs
2. Verify environment variables
3. Test API endpoints: `https://your-api.com/health`
4. Check database connectivity

Your app will be live and accessible worldwide! 🌍