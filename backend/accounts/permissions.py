from rest_framework.permissions import BasePermission

STAFF_GROUP = "Персонал аптеки"


class IsStaff(BasePermission):
    """Доступ к рабочему месту: сотрудник аптеки или администратор."""

    message = "Раздел доступен только сотрудникам аптеки."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.is_superuser or user.groups.filter(name=STAFF_GROUP).exists())
        )
