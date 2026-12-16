"""Модуль М4: отчёты для сотрудника аптеки."""

import csv
from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Count, F, Sum
from django.http import HttpResponse
from django.urls import path
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsStaff
from orders.models import Order, OrderItem

DEFAULT_PERIOD_DAYS = 30


class RevenuePointSerializer(serializers.Serializer):
    date = serializers.DateField()
    orders = serializers.IntegerField()
    revenue = serializers.DecimalField(max_digits=14, decimal_places=2)


class StatusPointSerializer(serializers.Serializer):
    status = serializers.CharField()
    status_display = serializers.CharField()
    orders = serializers.IntegerField()
    revenue = serializers.DecimalField(max_digits=14, decimal_places=2)


class TopProductSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    product_name = serializers.CharField()
    quantity = serializers.IntegerField()
    revenue = serializers.DecimalField(max_digits=14, decimal_places=2)


class ReportSummarySerializer(serializers.Serializer):
    date_from = serializers.DateField()
    date_to = serializers.DateField()
    orders_total = serializers.IntegerField()
    revenue_total = serializers.DecimalField(max_digits=14, decimal_places=2)
    average_order = serializers.DecimalField(max_digits=14, decimal_places=2)
    revenue_by_day = RevenuePointSerializer(many=True)
    orders_by_status = StatusPointSerializer(many=True)
    top_products = TopProductSerializer(many=True)


PERIOD_PARAMS = [
    OpenApiParameter("date_from", str, description="Начало периода, ГГГГ-ММ-ДД"),
    OpenApiParameter("date_to", str, description="Конец периода, ГГГГ-ММ-ДД"),
]


def parse_period(request):
    """Период из адреса. По умолчанию — последние 30 дней."""
    today = timezone.localdate()
    raw_to = request.query_params.get("date_to")
    raw_from = request.query_params.get("date_from")
    date_to = date.fromisoformat(raw_to) if raw_to else today
    date_from = (
        date.fromisoformat(raw_from)
        if raw_from
        else date_to - timedelta(days=DEFAULT_PERIOD_DAYS - 1)
    )
    if date_from > date_to:
        date_from, date_to = date_to, date_from
    return date_from, date_to


def period_orders(date_from, date_to):
    return Order.objects.filter(created_at__date__gte=date_from, created_at__date__lte=date_to)


def build_summary(date_from, date_to):
    orders = period_orders(date_from, date_to).exclude(status=Order.Status.CANCELLED)

    revenue_by_day = [
        {
            "date": row["created_at__date"],
            "orders": row["orders"],
            "revenue": row["revenue"] or Decimal(0),
        }
        for row in orders.values("created_at__date")
        .annotate(orders=Count("id"), revenue=Sum("total", default=Decimal(0)))
        .order_by("created_at__date")
    ]

    statuses = {value: label for value, label in Order.Status.choices}
    orders_by_status = [
        {
            "status": row["status"],
            "status_display": statuses.get(row["status"], row["status"]),
            "orders": row["orders"],
            "revenue": row["revenue"] or Decimal(0),
        }
        for row in period_orders(date_from, date_to)
        .values("status")
        .annotate(orders=Count("id"), revenue=Sum("total", default=Decimal(0)))
        .order_by("status")
    ]

    top_products = list(
        OrderItem.objects.filter(
            order__created_at__date__gte=date_from,
            order__created_at__date__lte=date_to,
        )
        .exclude(order__status=Order.Status.CANCELLED)
        # Стоимость строки считаем отдельной аннотацией: в values()+annotate() составное
        # выражение внутри Sum() Django отвергает («is an aggregate»)
        .annotate(line_total=F("price") * F("quantity"))
        .values("product_id", "product_name")
        .annotate(quantity=Sum("quantity"), revenue=Sum("line_total"))
        .order_by("-revenue")[:10]
    )

    revenue_total = sum((row["revenue"] for row in revenue_by_day), Decimal(0))
    orders_total = sum(row["orders"] for row in revenue_by_day)
    return {
        "date_from": date_from,
        "date_to": date_to,
        "orders_total": orders_total,
        "revenue_total": revenue_total,
        "average_order": (revenue_total / orders_total).quantize(Decimal("0.01"))
        if orders_total
        else Decimal(0),
        "revenue_by_day": revenue_by_day,
        "orders_by_status": orders_by_status,
        "top_products": top_products,
    }


class ReportSummaryView(APIView):
    """Сводка за период: выручка по дням, заказы по статусам, топ-10 препаратов."""

    permission_classes = [permissions.IsAuthenticated, IsStaff]

    @extend_schema(parameters=PERIOD_PARAMS, responses=ReportSummarySerializer)
    def get(self, request):
        date_from, date_to = parse_period(request)
        return Response(ReportSummarySerializer(build_summary(date_from, date_to)).data)


class OrdersCsvView(APIView):
    """Выгрузка заказов за период. Файл формирует сервер, фронтенд скачивает его с токеном."""

    permission_classes = [permissions.IsAuthenticated, IsStaff]

    @extend_schema(parameters=PERIOD_PARAMS, responses={(200, "text/csv"): bytes})
    def get(self, request):
        date_from, date_to = parse_period(request)
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = (
            f'attachment; filename="orders_{date_from:%Y%m%d}_{date_to:%Y%m%d}.csv"'
        )
        response.write("\ufeff")  # BOM, чтобы Excel понял UTF-8
        writer = csv.writer(response, delimiter=";")
        writer.writerow(["Номер", "Дата", "Статус", "Получатель", "Телефон", "Способ", "Итого"])
        for order in period_orders(date_from, date_to).order_by("created_at"):
            writer.writerow(
                [
                    order.pk,
                    timezone.localtime(order.created_at).strftime("%d.%m.%Y %H:%M"),
                    order.get_status_display(),
                    order.customer_name,
                    order.phone,
                    order.get_delivery_display(),
                    order.total,
                ]
            )
        return response


urlpatterns = [
    path("reports/summary/", ReportSummaryView.as_view(), name="api-report-summary"),
    path("reports/orders.csv", OrdersCsvView.as_view(), name="api-report-orders-csv"),
]
