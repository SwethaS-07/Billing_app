import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:permission_handler/permission_handler.dart';

enum ContactPickStatus {
  selected,
  cancelled,
  unavailable,
  denied,
  permanentlyDenied,
}

class ContactSelection {
  final String name;
  final String phone;

  const ContactSelection({required this.name, required this.phone});
}

class ContactPickResult {
  final ContactPickStatus status;
  final ContactSelection? contact;

  const ContactPickResult(this.status, {this.contact});
}

class ContactPicker {
  static const _channel = MethodChannel('billing_app/contact_picker');

  Future<ContactPickResult> pickContact() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return const ContactPickResult(ContactPickStatus.unavailable);
    }

    var permission = await Permission.contacts.status;
    if (!permission.isGranted && !permission.isPermanentlyDenied) {
      permission = await Permission.contacts.request();
    }
    if (permission.isPermanentlyDenied) {
      return const ContactPickResult(ContactPickStatus.permanentlyDenied);
    }
    if (!permission.isGranted) {
      return const ContactPickResult(ContactPickStatus.denied);
    }

    try {
      final selected = await _channel.invokeMapMethod<String, String>(
        'pickContact',
      );
      if (selected == null) {
        return const ContactPickResult(ContactPickStatus.cancelled);
      }
      return ContactPickResult(
        ContactPickStatus.selected,
        contact: ContactSelection(
          name: selected['name']?.trim() ?? '',
          phone: selected['phone']?.trim() ?? '',
        ),
      );
    } on MissingPluginException {
      return const ContactPickResult(ContactPickStatus.unavailable);
    }
  }
}
