"""Настройки для тестов: быстрый хешер паролей и письма в памяти."""

from .base import *

PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"

# Отладочная панель не нужна, а её middleware замедляет тесты
DEBUG = False
