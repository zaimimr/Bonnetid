package no.irn.bonnetid.widget

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.database.Cursor
import android.net.Uri
import android.os.Build
import android.os.Bundle
import java.security.MessageDigest
import org.json.JSONObject

private const val LEGACY_PACKAGE = "no.irn.bonnetid"
private const val IRN_PACKAGE = "no.irn.prayertimes"
private const val AUTHORITY = "$LEGACY_PACKAGE.handoff"
private const val METHOD_SNAPSHOT = "snapshot"
private const val METHOD_MARK = "mark"
private const val HANDOFF_FIELD = "handoff"

object HandoffPeer {
  private val certificates = mapOf(
    LEGACY_PACKAGE to "04ebeda17ea9c58b6714b8f830d21192e071528a656b1572da5fbba347bf4eff",
    IRN_PACKAGE to "e397caa991e4c0a03c6d7d3a9631c84524d799d342ca5173657cab042a4215aa",
  )

  fun trusted(context: Context, packageName: String): Boolean {
    val pinned = certificates[packageName]?.chunked(2)?.map { it.toInt(16).toByte() }?.toByteArray()
      ?: return false
    val packages = context.packageManager
    if (packages.checkSignatures(context.packageName, packageName) == PackageManager.SIGNATURE_MATCH) {
      return true
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      return packages.hasSigningCertificate(packageName, pinned, PackageManager.CERT_INPUT_SHA256)
    }
    val signatures = try {
      @Suppress("DEPRECATION")
      packages.getPackageInfo(packageName, PackageManager.GET_SIGNATURES).signatures
    } catch (_: PackageManager.NameNotFoundException) {
      null
    }
    return signatures?.size == 1 &&
      MessageDigest.getInstance("SHA-256").digest(signatures[0].toByteArray()).contentEquals(pinned)
  }

  fun readSnapshot(context: Context): String? = call(context, METHOD_SNAPSHOT, null)?.getString(SNAPSHOT_KEY)

  fun mark(context: Context, key: String) {
    call(context, METHOD_MARK, key)
  }

  private fun call(context: Context, method: String, arg: String?): Bundle? {
    if (context.packageName != IRN_PACKAGE) return null
    val provider = context.packageManager.resolveContentProvider(AUTHORITY, 0) ?: return null
    if (provider.packageName != LEGACY_PACKAGE || !trusted(context, LEGACY_PACKAGE)) return null
    return try {
      context.contentResolver.call(Uri.parse("content://$AUTHORITY"), method, arg, null)
    } catch (_: Exception) {
      null
    }
  }
}

class HandoffProvider : ContentProvider() {
  override fun onCreate() = true

  override fun call(method: String, arg: String?, extras: Bundle?): Bundle? {
    val context = context ?: return null
    if (context.packageName != LEGACY_PACKAGE || callingPackage != IRN_PACKAGE) return null
    if (!HandoffPeer.trusted(context, IRN_PACKAGE)) return null
    return when (method) {
      METHOD_SNAPSHOT -> Bundle().apply { putString(SNAPSHOT_KEY, handoffSnapshot(context)) }
      METHOD_MARK -> {
        val parts = arg?.split("|")
        if (parts?.size == 2) PrayerLogStore.mark(context, parts[0], parts[1], null)
        Bundle()
      }
      else -> null
    }
  }

  private fun handoffSnapshot(context: Context): String? {
    val raw = context
      .getSharedPreferences(SNAPSHOT_PREFS, Context.MODE_PRIVATE)
      .getString(SNAPSHOT_KEY, null)
      ?: return null
    val handoff = try {
      JSONObject(raw).optJSONObject(HANDOFF_FIELD)
    } catch (_: Exception) {
      null
    }
    return handoff?.let { JSONObject().put(HANDOFF_FIELD, it).toString() }
  }

  override fun query(
    uri: Uri,
    projection: Array<out String>?,
    selection: String?,
    selectionArgs: Array<out String>?,
    sortOrder: String?,
  ): Cursor? = null

  override fun getType(uri: Uri): String? = null

  override fun insert(uri: Uri, values: ContentValues?): Uri? = null

  override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?) = 0

  override fun update(
    uri: Uri,
    values: ContentValues?,
    selection: String?,
    selectionArgs: Array<out String>?,
  ) = 0
}
