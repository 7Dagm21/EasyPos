"""Errors that DRF turns into responses."""

from rest_framework import status
from rest_framework.exceptions import APIException


class EmailDeliveryError(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "We couldn't send the email right now. Please try again later."
    default_code = "email_not_sent"


class SMSDeliveryError(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "We couldn't send the text message right now. Please try again later."
    default_code = "sms_not_sent"


class OTPError(APIException):
    """A code that can't be sent or accepted. Extra values are added to the response."""

    def __init__(self, message: str, status_code: int = status.HTTP_400_BAD_REQUEST, **extra):
        super().__init__({"detail": message, **extra})
        self.status_code = status_code
