"""
Django settings for plataforma project.
"""

from pathlib import Path
import os
import dj_database_url

BASE_DIR = Path(__file__).resolve().parent.parent

# =========================================
# SEGURANÇA
# =========================================
SECRET_KEY = os.environ.get("SECRET_KEY", "django-insecure-dev-key")
DEBUG = False

ALLOWED_HOSTS = [
    "nexastore-xw5y.onrender.com",
    "nexastoreofficial.com.br",
    "www.nexastoreofficial.com.br",
    ".nexastoreofficial.com.br",
    "127.0.0.1",
    "localhost",
]

CSRF_TRUSTED_ORIGINS = [
    "https://nexastore-xw5y.onrender.com",
    "https://nexastoreofficial.com.br",
    "https://www.nexastoreofficial.com.br",
    "https://*.nexastoreofficial.com.br",
]

NEXA_CHECKOUT_DEMO = False

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# =========================================
# URL BASE
# =========================================
PLATFORM_BASE_URL = os.environ.get(
    "PLATFORM_BASE_URL",
    "https://nexastoreofficial.com.br"
)

MERCADOPAGO_WEBHOOK_URL = f"{PLATFORM_BASE_URL}/webhooks/mercadopago/"
MERCADOPAGO_REDIRECT_URI = f"{PLATFORM_BASE_URL}/painel/pagamentos/callback/"

# =========================================
# MERCADO PAGO
# =========================================
MERCADOPAGO_PUBLIC_KEY = os.environ.get("MERCADOPAGO_PUBLIC_KEY", "")
MERCADOPAGO_ACCESS_TOKEN = os.environ.get("MERCADOPAGO_ACCESS_TOKEN", "")
MERCADOPAGO_CLIENT_ID = os.environ.get("MERCADOPAGO_CLIENT_ID", "")
MERCADOPAGO_CLIENT_SECRET = os.environ.get("MERCADOPAGO_CLIENT_SECRET", "")


# =========================================
# LOGIN
# =========================================
LOGIN_URL = "/entrar/"
LOGIN_REDIRECT_URL = "/painel/"
LOGOUT_REDIRECT_URL = "/"

# =========================================
# APPS
# =========================================
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",

    "cloudinary",
    "cloudinary_storage",

    "produtos",
    "lojas",
]

# =========================================
# MIDDLEWARE
# =========================================
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    'plataforma.middleware.SubdominioMiddleware'
]

# =========================================
# URLS
# =========================================
ROOT_URLCONF = "plataforma.urls"
CSRF_FAILURE_VIEW = "lojas.views.csrf_erro"

# =========================================
# TEMPLATES
# =========================================
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "plataforma.wsgi.application"

# =========================================
# BANCO DE DADOS
# =========================================
DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()

if DATABASE_URL:
    DATABASE_URL = str(DATABASE_URL).strip().replace("b'", "").replace("'", "")

    DATABASES = {
        "default": dj_database_url.parse(
            DATABASE_URL,
            conn_max_age=600,
            ssl_require=False,
        )
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

# =========================================
# SENHA
# =========================================
AUTH_PASSWORD_VALIDATORS = []

# =========================================
# IDIOMA
# =========================================
LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Sao_Paulo"
USE_I18N = True
USE_TZ = True

# =========================================
# STATIC / MEDIA
# =========================================
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

# =========================================
# CLOUDINARY (IMAGENS)
# =========================================
CLOUDINARY_STORAGE = {
    "CLOUD_NAME": os.environ.get("CLOUDINARY_CLOUD_NAME", ""),
    "API_KEY": os.environ.get("CLOUDINARY_API_KEY", ""),
    "API_SECRET": os.environ.get("CLOUDINARY_API_SECRET", ""),
}

STORAGES = {
    "default": {
        "BACKEND": "cloudinary_storage.storage.MediaCloudinaryStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    },
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# =========================================
# EMAIL
# =========================================
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "bsg181818@gmail.com")
SERVER_EMAIL = DEFAULT_FROM_EMAIL

BREVO_API_KEY = os.environ.get("BREVO_API_KEY", "").strip()

# Serviço comercial isolado. Nunca usar o banco local versionado no Render.
if os.getenv("RENDER") or os.getenv("NEXA_PRODUCAO") == "1":
    from urllib.parse import urlsplit
    from django.core.exceptions import ImproperlyConfigured

    homologacao = os.getenv("NEXA_HOMOLOGACAO") == "1"
    if homologacao:
        endereco = os.getenv("RENDER_EXTERNAL_URL", "")
        url = urlsplit(endereco)
        if (os.getenv("NEXA_PRODUCAO") == "1" or not os.getenv("RENDER")
                or url.scheme != "https" or not url.hostname
                or not url.hostname.startswith("nexastore-homologacao")
                or not url.hostname.endswith(".onrender.com")):
            raise ImproperlyConfigured("A homologação exige um serviço Render exclusivo.")
        PLATFORM_BASE_URL = endereco
        NEXA_CHECKOUT_DEMO = os.getenv("NEXA_CHECKOUT_DEMO") == "1"
        MERCADOPAGO_WEBHOOK_URL = f"{PLATFORM_BASE_URL}/webhooks/mercadopago/"
        MERCADOPAGO_REDIRECT_URI = f"{PLATFORM_BASE_URL}/painel/pagamentos/callback/"
        ALLOWED_HOSTS = [url.hostname]
        CSRF_TRUSTED_ORIGINS = [endereco]
        DATABASES = {"default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": "/tmp/nexastore-homologacao.sqlite3",
        }}
        # A vitrine de homologação usa dados e imagens fictícios e não cobra.
        MIDDLEWARE.insert(0, "plataforma.middleware.VitrineHomologacaoMiddleware")
    elif not DATABASE_URL or not DATABASE_URL.startswith(("postgres://", "postgresql://")):
        raise ImproperlyConfigured("Configure PostgreSQL dedicado ao comércio.")
    if not os.getenv("SECRET_KEY") or len(SECRET_KEY) < (32 if homologacao else 50):
        raise ImproperlyConfigured("Configure uma SECRET_KEY própria para o comércio.")
    if not PLATFORM_BASE_URL.startswith("https://") or PLATFORM_BASE_URL.rstrip("/") in (
        "https://www.nexastoreofficial.com.br", "https://nexastoreofficial.com.br"
    ):
        raise ImproperlyConfigured("Configure a URL HTTPS exclusiva da loja.")
    SECURE_SSL_REDIRECT = True
    SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = 3600
    SESSION_COOKIE_NAME = "nexa_comercio"
    CSRF_COOKIE_NAME = "csrftoken"
