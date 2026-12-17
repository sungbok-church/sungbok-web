// 자동 생성 — `pnpm db:types`. 손으로 고치지 않는다(변경 파일을 고치고 다시 만든다).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "albums": {
                  Row: {
                    "category_group": string,"category_id": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"deleted_by": string | null,"id": string,"images_list_id": string,"slug": string,"status": Database["public"]['Enums']["content_status"],"title": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category_group"?: string,"category_id": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"images_list_id": string,"slug"?: string,"status"?: Database["public"]['Enums']["content_status"],"title": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "category_group"?: string,"category_id"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"images_list_id"?: string,"slug"?: string,"status"?: Database["public"]['Enums']["content_status"],"title"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "albums_category_group_category_id_fkey"
      columns: ["category_group","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["group_key","id"]
    },{
      foreignKeyName: "albums_images_list_id_fkey"
      columns: ["images_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": Database["public"]['Enums']["audit_action"],"actor_id": string | null,"at": string,"changes": NonNullable<Json>,"id": number,"parent_id": string | null,"parent_table": string | null,"row_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": Database["public"]['Enums']["audit_action"],"actor_id"?: string | null,"at"?: string,"changes"?: NonNullable<Json>,"id"?: never,"parent_id"?: string | null,"parent_table"?: string | null,"row_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: Database["public"]['Enums']["audit_action"],"actor_id"?: string | null,"at"?: string,"changes"?: NonNullable<Json>,"id"?: never,"parent_id"?: string | null,"parent_table"?: string | null,"row_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"bulletins": {
                  Row: {
                    "created_at": string,"created_by": string | null,"date": string,"deleted_at": string | null,"deleted_by": string | null,"id": string,"pages_list_id": string,"status": Database["public"]['Enums']["content_status"],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"date": string,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"pages_list_id": string,"status"?: Database["public"]['Enums']["content_status"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"date"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"pages_list_id"?: string,"status"?: Database["public"]['Enums']["content_status"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bulletins_pages_list_id_fkey"
      columns: ["pages_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"created_by": string | null,"group_key": string,"id": string,"is_active": boolean,"label": string,"slug": string,"sort": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"group_key": string,"id"?: string,"is_active"?: boolean,"label": string,"slug": string,"sort"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"group_key"?: string,"id"?: string,"is_active"?: boolean,"label"?: string,"slug"?: string,"sort"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_group_key_fkey"
      columns: ["group_key"]
isOneToOne: false
      referencedRelation: "category_groups"
      referencedColumns: ["key"]
    }
                  ]
                },"category_groups": {
                  Row: {
                    "key": string,"name": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"name": string,"sort"?: number
                  }
                  Update: {
                    "key"?: string,"name"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"church_location": {
                  Row: {
                    "address": string,"address_detail": string | null,"created_at": string,"created_by": string | null,"email": string | null,"fax": string | null,"id": string,"parking": string | null,"phone": string,"phone_hours": string | null,"singleton": boolean,"transit": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string,"address_detail"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"fax"?: string | null,"id"?: string,"parking"?: string | null,"phone"?: string,"phone_hours"?: string | null,"singleton"?: boolean,"transit"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "address"?: string,"address_detail"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"fax"?: string | null,"id"?: string,"parking"?: string | null,"phone"?: string,"phone_hours"?: string | null,"singleton"?: boolean,"transit"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"code_groups": {
                  Row: {
                    "description": string | null,"is_locked": boolean,"key": string,"name": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"is_locked"?: boolean,"key": string,"name": string,"sort"?: number
                  }
                  Update: {
                    "description"?: string | null,"is_locked"?: boolean,"key"?: string,"name"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"codes": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"group_key": string,"id": string,"is_active": boolean,"label": string,"sort": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by"?: string | null,"group_key": string,"id"?: string,"is_active"?: boolean,"label": string,"sort"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"group_key"?: string,"id"?: string,"is_active"?: boolean,"label"?: string,"sort"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "codes_group_key_fkey"
      columns: ["group_key"]
isOneToOne: false
      referencedRelation: "code_groups"
      referencedColumns: ["key"]
    }
                  ]
                },"department_staff": {
                  Row: {
                    "created_at": string,"created_by": string | null,"department_id": string,"greeting": string | null,"id": string,"name": string,"photo_list_id": string | null,"role_group": string,"role_id": string,"sort": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"department_id": string,"greeting"?: string | null,"id"?: string,"name": string,"photo_list_id"?: string | null,"role_group"?: string,"role_id": string,"sort": number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"department_id"?: string,"greeting"?: string | null,"id"?: string,"name"?: string,"photo_list_id"?: string | null,"role_group"?: string,"role_id"?: string,"sort"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "department_staff_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "department_staff_photo_list_id_fkey"
      columns: ["photo_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "department_staff_role_group_role_id_fkey"
      columns: ["role_group","role_id"]
isOneToOne: false
      referencedRelation: "codes"
      referencedColumns: ["group_key","id"]
    }
                  ]
                },"departments": {
                  Row: {
                    "ages": string,"created_at": string,"created_by": string | null,"extra": string | null,"id": string,"intro": string,"photos_list_id": string,"slug": Database["public"]['Enums']["department_slug"],"tagline": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ages": string,"created_at"?: string,"created_by"?: string | null,"extra"?: string | null,"id"?: string,"intro": string,"photos_list_id": string,"slug": Database["public"]['Enums']["department_slug"],"tagline": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "ages"?: string,"created_at"?: string,"created_by"?: string | null,"extra"?: string | null,"id"?: string,"intro"?: string,"photos_list_id"?: string,"slug"?: Database["public"]['Enums']["department_slug"],"tagline"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "departments_photos_list_id_fkey"
      columns: ["photos_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    }
                  ]
                },"file_lists": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"menu_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"menu_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"menu_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "file_lists_menu_id_fkey"
      columns: ["menu_id"]
isOneToOne: false
      referencedRelation: "menus"
      referencedColumns: ["id"]
    }
                  ]
                },"files": {
                  Row: {
                    "alt": string | null,"bucket": string,"bytes": number,"created_at": string,"created_by": string | null,"height": number | null,"id": string,"kind": Database["public"]['Enums']["file_kind"],"list_id": string,"original_name": string,"path": string,"sort": number,"updated_at": string,"updated_by": string | null,"variants": Json | null,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: string | null,"bucket": string,"bytes": number,"created_at"?: string,"created_by"?: string | null,"height"?: number | null,"id"?: string,"kind": Database["public"]['Enums']["file_kind"],"list_id": string,"original_name": string,"path": string,"sort": number,"updated_at"?: string,"updated_by"?: string | null,"variants"?: Json | null,"width"?: number | null
                  }
                  Update: {
                    "alt"?: string | null,"bucket"?: string,"bytes"?: number,"created_at"?: string,"created_by"?: string | null,"height"?: number | null,"id"?: string,"kind"?: Database["public"]['Enums']["file_kind"],"list_id"?: string,"original_name"?: string,"path"?: string,"sort"?: number,"updated_at"?: string,"updated_by"?: string | null,"variants"?: Json | null,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "files_list_id_fkey"
      columns: ["list_id"]
isOneToOne: false
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    }
                  ]
                },"group_permissions": {
                  Row: {
                    "action": Database["public"]['Enums']["permission_action"],"created_at": string,"created_by": string | null,"group_id": string,"menu_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": Database["public"]['Enums']["permission_action"],"created_at"?: string,"created_by"?: string | null,"group_id": string,"menu_id": string
                  }
                  Update: {
                    "action"?: Database["public"]['Enums']["permission_action"],"created_at"?: string,"created_by"?: string | null,"group_id"?: string,"menu_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_permissions_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_permissions_menu_id_fkey"
      columns: ["menu_id"]
isOneToOne: false
      referencedRelation: "menus"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "created_at": string,"created_by": string | null,"description": string | null,"id": string,"is_active": boolean,"is_system": boolean,"key": string | null,"name": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_active"?: boolean,"is_system"?: boolean,"key"?: string | null,"name": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_active"?: boolean,"is_system"?: boolean,"key"?: string | null,"name"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"history_page": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"pages": NonNullable<Json>,"photos_list_id": string | null,"singleton": boolean,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"pages": NonNullable<Json>,"photos_list_id"?: string | null,"singleton"?: boolean,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"pages"?: NonNullable<Json>,"photos_list_id"?: string | null,"singleton"?: boolean,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "history_page_photos_list_id_fkey"
      columns: ["photos_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    }
                  ]
                },"home_hero": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"is_default": boolean,"kind": Database["public"]['Enums']["hero_media_kind"],"name": string,"photo_list_id": string,"show_from": string | null,"show_until": string | null,"updated_at": string,"updated_by": string | null,"youtube_video_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_default"?: boolean,"kind"?: Database["public"]['Enums']["hero_media_kind"],"name"?: string,"photo_list_id": string,"show_from"?: string | null,"show_until"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"youtube_video_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_default"?: boolean,"kind"?: Database["public"]['Enums']["hero_media_kind"],"name"?: string,"photo_list_id"?: string,"show_from"?: string | null,"show_until"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"youtube_video_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "home_hero_photo_list_id_fkey"
      columns: ["photo_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    }
                  ]
                },"home_page": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"motto_accent": string | null,"motto_eyebrow": string,"motto_text": string,"motto_verse": string | null,"singleton": boolean,"strip_list_id": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"motto_accent"?: string | null,"motto_eyebrow"?: string,"motto_text"?: string,"motto_verse"?: string | null,"singleton"?: boolean,"strip_list_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"motto_accent"?: string | null,"motto_eyebrow"?: string,"motto_text"?: string,"motto_verse"?: string | null,"singleton"?: boolean,"strip_list_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "home_page_strip_list_id_fkey"
      columns: ["strip_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    }
                  ]
                },"menus": {
                  Row: {
                    "actions": (Database["public"]['Enums']["permission_action"])[],"area": Database["public"]['Enums']["menu_area"],"child_kinds": (Database["public"]['Enums']["site_page_kind"])[],"created_at": string,"created_by": string | null,"default_label": string,"id": string,"is_active": boolean,"is_locked": boolean,"key": string,"kind": Database["public"]['Enums']["site_page_kind"],"label": string | null,"parent_id": string | null,"path": string | null,"sort": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actions"?: (Database["public"]['Enums']["permission_action"])[],"area": Database["public"]['Enums']["menu_area"],"child_kinds"?: (Database["public"]['Enums']["site_page_kind"])[],"created_at"?: string,"created_by"?: string | null,"default_label": string,"id"?: string,"is_active"?: boolean,"is_locked"?: boolean,"key": string,"kind"?: Database["public"]['Enums']["site_page_kind"],"label"?: string | null,"parent_id"?: string | null,"path"?: string | null,"sort"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "actions"?: (Database["public"]['Enums']["permission_action"])[],"area"?: Database["public"]['Enums']["menu_area"],"child_kinds"?: (Database["public"]['Enums']["site_page_kind"])[],"created_at"?: string,"created_by"?: string | null,"default_label"?: string,"id"?: string,"is_active"?: boolean,"is_locked"?: boolean,"key"?: string,"kind"?: Database["public"]['Enums']["site_page_kind"],"label"?: string | null,"parent_id"?: string | null,"path"?: string | null,"sort"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "menus_parent_id_area_fkey"
      columns: ["parent_id","area"]
isOneToOne: false
      referencedRelation: "menus"
      referencedColumns: ["id","area"]
    }
                  ]
                },"newcomer_guide": {
                  Row: {
                    "bg_list_id": string | null,"created_at": string,"created_by": string | null,"eyebrow": string,"heading": string,"id": string,"lead": string,"singleton": boolean,"steps": NonNullable<Json>,"updated_at": string,"updated_by": string | null,"weeks": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "bg_list_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"eyebrow"?: string,"heading"?: string,"id"?: string,"lead": string,"singleton"?: boolean,"steps": NonNullable<Json>,"updated_at"?: string,"updated_by"?: string | null,"weeks": NonNullable<Json>
                  }
                  Update: {
                    "bg_list_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"eyebrow"?: string,"heading"?: string,"id"?: string,"lead"?: string,"singleton"?: boolean,"steps"?: NonNullable<Json>,"updated_at"?: string,"updated_by"?: string | null,"weeks"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "newcomer_guide_bg_list_id_fkey"
      columns: ["bg_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    }
                  ]
                },"newcomers": {
                  Row: {
                    "consent_at": string,"consent_version": string,"created_at": string,"handled_at": string | null,"handled_by": string | null,"id": string,"intent": Database["public"]['Enums']["newcomer_intent"],"message": string | null,"name": string,"note": string | null,"phone": string,"status": Database["public"]['Enums']["newcomer_status"],"updated_at": string,"updated_by": string | null,"visit_date": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_at": string,"consent_version": string,"created_at"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"intent": Database["public"]['Enums']["newcomer_intent"],"message"?: string | null,"name": string,"note"?: string | null,"phone": string,"status"?: Database["public"]['Enums']["newcomer_status"],"updated_at"?: string,"updated_by"?: string | null,"visit_date"?: string | null
                  }
                  Update: {
                    "consent_at"?: string,"consent_version"?: string,"created_at"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"intent"?: Database["public"]['Enums']["newcomer_intent"],"message"?: string | null,"name"?: string,"note"?: string | null,"phone"?: string,"status"?: Database["public"]['Enums']["newcomer_status"],"updated_at"?: string,"updated_by"?: string | null,"visit_date"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"news_videos": {
                  Row: {
                    "category_group": string,"category_id": string,"created_at": string,"created_by": string | null,"date": string,"date_from": Database["public"]['Enums']["date_source"],"deleted_at": string | null,"deleted_by": string | null,"description": string | null,"feed": Database["public"]['Enums']["news_feed"],"id": string,"legacy_id": string | null,"poster": string | null,"status": Database["public"]['Enums']["content_status"],"thumbnail": string | null,"title": string,"updated_at": string,"updated_by": string | null,"video_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category_group"?: never,"category_id": string,"created_at"?: string,"created_by"?: string | null,"date": string,"date_from"?: Database["public"]['Enums']["date_source"],"deleted_at"?: string | null,"deleted_by"?: string | null,"description"?: string | null,"feed": Database["public"]['Enums']["news_feed"],"id"?: string,"legacy_id"?: string | null,"poster"?: string | null,"status"?: Database["public"]['Enums']["content_status"],"thumbnail"?: string | null,"title": string,"updated_at"?: string,"updated_by"?: string | null,"video_id"?: string | null
                  }
                  Update: {
                    "category_group"?: never,"category_id"?: string,"created_at"?: string,"created_by"?: string | null,"date"?: string,"date_from"?: Database["public"]['Enums']["date_source"],"deleted_at"?: string | null,"deleted_by"?: string | null,"description"?: string | null,"feed"?: Database["public"]['Enums']["news_feed"],"id"?: string,"legacy_id"?: string | null,"poster"?: string | null,"status"?: Database["public"]['Enums']["content_status"],"thumbnail"?: string | null,"title"?: string,"updated_at"?: string,"updated_by"?: string | null,"video_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "news_videos_category_group_category_id_fkey"
      columns: ["category_group","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["group_key","id"]
    }
                  ]
                },"pastors": {
                  Row: {
                    "created_at": string,"created_by": string | null,"greeting": string,"headline": string,"id": string,"name": string,"photo_list_id": string | null,"role": Database["public"]['Enums']["pastor_role"],"salutation": string,"sign_list_id": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"greeting": string,"headline": string,"id"?: string,"name": string,"photo_list_id"?: string | null,"role": Database["public"]['Enums']["pastor_role"],"salutation": string,"sign_list_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"greeting"?: string,"headline"?: string,"id"?: string,"name"?: string,"photo_list_id"?: string | null,"role"?: Database["public"]['Enums']["pastor_role"],"salutation"?: string,"sign_list_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pastors_photo_list_id_fkey"
      columns: ["photo_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pastors_sign_list_id_fkey"
      columns: ["sign_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"created_by": string | null,"department": Database["public"]['Enums']["department_slug"] | null,"email": string,"id": string,"is_active": boolean,"must_change_password": boolean,"name": string,"notify_email": string | null,"notify_kinds": (Database["public"]['Enums']["notification_kind"])[],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"department"?: Database["public"]['Enums']["department_slug"] | null,"email": string,"id": string,"is_active"?: boolean,"must_change_password"?: boolean,"name": string,"notify_email"?: string | null,"notify_kinds"?: (Database["public"]['Enums']["notification_kind"])[],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"department"?: Database["public"]['Enums']["department_slug"] | null,"email"?: string,"id"?: string,"is_active"?: boolean,"must_change_password"?: boolean,"name"?: string,"notify_email"?: string | null,"notify_kinds"?: (Database["public"]['Enums']["notification_kind"])[],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"resource_videos": {
                  Row: {
                    "created_at": string,"created_by": string | null,"resource_id": string,"video_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"resource_id": string,"video_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"resource_id"?: string,"video_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resource_videos_resource_id_fkey"
      columns: ["resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["id"]
    }
                  ]
                },"resources": {
                  Row: {
                    "created_at": string,"created_by": string | null,"date": string | null,"deleted_at": string | null,"deleted_by": string | null,"episode": number | null,"file_list_id": string | null,"id": string,"pages_list_id": string,"passage": string | null,"section": Database["public"]['Enums']["resource_section"],"series_group": string,"series_id": string,"slug": string,"status": Database["public"]['Enums']["content_status"],"title": string,"updated_at": string,"updated_by": string | null,"year": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"date"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"episode"?: number | null,"file_list_id"?: string | null,"id"?: string,"pages_list_id": string,"passage"?: string | null,"section": Database["public"]['Enums']["resource_section"],"series_group"?: never,"series_id": string,"slug"?: string,"status"?: Database["public"]['Enums']["content_status"],"title": string,"updated_at"?: string,"updated_by"?: string | null,"year"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"date"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"episode"?: number | null,"file_list_id"?: string | null,"id"?: string,"pages_list_id"?: string,"passage"?: string | null,"section"?: Database["public"]['Enums']["resource_section"],"series_group"?: never,"series_id"?: string,"slug"?: string,"status"?: Database["public"]['Enums']["content_status"],"title"?: string,"updated_at"?: string,"updated_by"?: string | null,"year"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "resources_file_list_id_fkey"
      columns: ["file_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resources_pages_list_id_fkey"
      columns: ["pages_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resources_series_group_series_id_fkey"
      columns: ["series_group","series_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["group_key","id"]
    }
                  ]
                },"site_brand": {
                  Row: {
                    "created_at": string,"created_by": string | null,"favicon_from": Database["public"]['Enums']["favicon_source"],"favicon_list_id": string | null,"id": string,"logo_list_id": string | null,"singleton": boolean,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"favicon_from"?: Database["public"]['Enums']["favicon_source"],"favicon_list_id"?: string | null,"id"?: string,"logo_list_id"?: string | null,"singleton"?: boolean,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"favicon_from"?: Database["public"]['Enums']["favicon_source"],"favicon_list_id"?: string | null,"id"?: string,"logo_list_id"?: string | null,"singleton"?: boolean,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_brand_favicon_list_id_fkey"
      columns: ["favicon_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_brand_logo_list_id_fkey"
      columns: ["logo_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_page": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"members": NonNullable<Json>,"photos_list_id": string | null,"singleton": boolean,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"members": NonNullable<Json>,"photos_list_id"?: string | null,"singleton"?: boolean,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"members"?: NonNullable<Json>,"photos_list_id"?: string | null,"singleton"?: boolean,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_page_photos_list_id_fkey"
      columns: ["photos_list_id"]
isOneToOne: true
      referencedRelation: "file_lists"
      referencedColumns: ["id"]
    }
                  ]
                },"submission_attempts": {
                  Row: {
                    "at": string,"id": number,"key_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at"?: string,"id"?: never,"key_hash": string
                  }
                  Update: {
                    "at"?: string,"id"?: never,"key_hash"?: string
                  }
                  Relationships: [
                    
                  ]
                },"training_page": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"singleton": boolean,"stages": NonNullable<Json>,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"singleton"?: boolean,"stages": NonNullable<Json>,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"singleton"?: boolean,"stages"?: NonNullable<Json>,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"user_groups": {
                  Row: {
                    "created_at": string,"created_by": string | null,"group_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"group_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"group_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_groups_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_groups_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"video_categories": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"menu_id": string,"name": string,"sort": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"menu_id": string,"name": string,"sort"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"menu_id"?: string,"name"?: string,"sort"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "video_categories_menu_id_fkey"
      columns: ["menu_id"]
isOneToOne: false
      referencedRelation: "menus"
      referencedColumns: ["id"]
    }
                  ]
                },"video_playlists": {
                  Row: {
                    "category_id": string,"created_at": string,"created_by": string | null,"id": string,"menu_id": string,"playlist_id": string,"sort": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"menu_id": string,"playlist_id": string,"sort"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"menu_id"?: string,"playlist_id"?: string,"sort"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "video_playlists_category_id_menu_id_fkey"
      columns: ["category_id","menu_id"]
isOneToOne: false
      referencedRelation: "video_categories"
      referencedColumns: ["id","menu_id"]
    }
                  ]
                },"worship_services": {
                  Row: {
                    "created_at": string,"created_by": string | null,"day": Database["public"]['Enums']["worship_day"],"department": Database["public"]['Enums']["department_slug"] | null,"id": string,"name": string,"note": string | null,"place": string,"sort": number,"starts_at": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"day": Database["public"]['Enums']["worship_day"],"department"?: Database["public"]['Enums']["department_slug"] | null,"id"?: string,"name": string,"note"?: string | null,"place": string,"sort": number,"starts_at": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"day"?: Database["public"]['Enums']["worship_day"],"department"?: Database["public"]['Enums']["department_slug"] | null,"id"?: string,"name"?: string,"note"?: string | null,"place"?: string,"sort"?: number,"starts_at"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"youtube_channel_playlists": {
                  Row: {
                    "item_count": number,"playlist_id": string,"position": number,"synced_at": string,"thumbnail": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "item_count"?: number,"playlist_id": string,"position": number,"synced_at"?: string,"thumbnail"?: string | null,"title": string
                  }
                  Update: {
                    "item_count"?: number,"playlist_id"?: string,"position"?: number,"synced_at"?: string,"thumbnail"?: string | null,"title"?: string
                  }
                  Relationships: [
                    
                  ]
                },"youtube_sync": {
                  Row: {
                    "claimed_at": string | null,"item_counts": NonNullable<Json>,"page": string,"synced_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "claimed_at"?: string | null,"item_counts"?: NonNullable<Json>,"page": string,"synced_at"?: string | null
                  }
                  Update: {
                    "claimed_at"?: string | null,"item_counts"?: NonNullable<Json>,"page"?: string,"synced_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"youtube_videos": {
                  Row: {
                    "added_at": string | null,"description": string,"page": string,"playlist_ids": (string)[],"position": number,"poster": string,"published_at": string | null,"synced_at": string,"thumbnail": string,"title": string,"video_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string | null,"description"?: string,"page": string,"playlist_ids"?: (string)[],"position": number,"poster": string,"published_at"?: string | null,"synced_at"?: string,"thumbnail": string,"title": string,"video_id": string
                  }
                  Update: {
                    "added_at"?: string | null,"description"?: string,"page"?: string,"playlist_ids"?: (string)[],"position"?: number,"poster"?: string,"published_at"?: string | null,"synced_at"?: string,"thumbnail"?: string,"title"?: string,"video_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "actor_names":
{ Args: { "p_ids": (string)[] }; Returns: {
              "id": string,"name": string
            }[]
                           },
"can_manage_user":
{ Args: { "p_target": string }; Returns: boolean
                           },
"claim_youtube_sync":
{ Args: { "p_every": string,"p_page": string }; Returns: boolean
                           },
"create_group":
{ Args: { "p_description": string,"p_name": string,"p_permissions": (string)[] }; Returns: string
                           },
"deletable":
{ Args: { "p_ids": (string)[],"p_table": string }; Returns: (string)[]
                           },
"my_department_limit":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["department_slug"]
                           },
"my_permissions":
{ Args: Record<PropertyKey, never>; Returns: {
              "action": Database["public"]['Enums']["permission_action"],"menu_key": string
            }[]
                           },
"notify_emails":
{ Args: { "p_kind": Database["public"]['Enums']["notification_kind"] }; Returns: string[]
                           },
"notify_recipients":
{ Args: { "p_kind": Database["public"]['Enums']["notification_kind"] }; Returns: {
              "editable": boolean,"email": string,"id": string,"name": string,"notify_email": string,"receives": boolean
            }[]
                           },
"orphan_storage_objects":
{ Args: { "p_limit"?: number }; Returns: string[]
                           },
"purge_expired":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"reorder_rows":
{ Args: { "p_ids": (string)[],"p_table": string }; Returns: undefined
                           },
"replace_channel_playlists":
{ Args: { "p_rows": Json }; Returns: number
                           },
"replace_youtube_videos":
{ Args: { "p_counts": Json,"p_page": string,"p_rows": Json }; Returns: number
                           },
"row_actor_names":
{ Args: { "p_key"?: string,"p_table": string }; Returns: {
              "id": string,"name": string
            }[]
                           },
"save_department":
{ Args: { "p_ages": string,"p_extra": string,"p_intro": string,"p_photos_list_id": string,"p_slug": Database["public"]['Enums']["department_slug"],"p_staff": Json,"p_tagline": string,"p_updated_at": string,"p_worship"?: Json,"p_worship_seen"?: Json }; Returns: string
                           },
"save_group":
{ Args: { "p_description": string,"p_id": string,"p_is_active": boolean,"p_name": string,"p_permissions": (string)[],"p_seen_permissions": (string)[],"p_updated_at": string }; Returns: string
                           },
"save_resource_videos":
{ Args: { "p_resource": string,"p_video_ids": (string)[] }; Returns: undefined
                           },
"save_user":
{ Args: { "p_department": Database["public"]['Enums']["department_slug"],"p_group_ids": (string)[],"p_id": string,"p_is_active": boolean,"p_name": string,"p_notify_email": string,"p_notify_kinds": (Database["public"]['Enums']["notification_kind"])[],"p_seen_group_ids": (string)[],"p_updated_at": string }; Returns: string
                           },
"save_video_categories":
{ Args: { "p_categories": Json,"p_menu": string,"p_seen": Json }; Returns: boolean
                           },
"save_video_menu":
{ Args: { "p_id": string,"p_label": string,"p_parent": string,"p_seen": string,"p_slug": string }; Returns: string
                           },
"save_worship":
{ Args: { "p_department"?: Database["public"]['Enums']["department_slug"],"p_rows": Json,"p_seen": Json }; Returns: boolean
                           },
"set_home_hero_default":
{ Args: { "p_id": string }; Returns: boolean
                           },
"storage_usage":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"youtube_video_counts":
{ Args: { "p_pages": (string)[] }; Returns: {
              "page": string,"videos": number
            }[]
                           }
          }
          Enums: {
            "audit_action": "INSERT"|"UPDATE"|"DELETE"|"EXPORT","content_status": "DRAFT"|"PUBLISHED","date_source": "EVENT"|"UPLOAD","department_slug": "INFANT"|"KINDERGARTEN"|"LOWER_ELEMENTARY"|"ELEMENTARY"|"MIDDLE"|"HIGH"|"YOUNG_ADULT"|"ENGLISH","favicon_source": "LOGO"|"OWN","file_kind": "IMAGE"|"PDF"|"HWP","hero_media_kind": "PHOTO"|"YOUTUBE","menu_area": "ADMIN"|"SITE","newcomer_intent": "REGISTER"|"INQUIRY","newcomer_status": "NEW"|"CONTACTED"|"DONE","news_feed": "ANNOUNCEMENTS"|"GARDEN","notification_kind": "NEWCOMER","pastor_role": "LEAD"|"EMERITUS","permission_action": "READ"|"CREATE"|"UPDATE"|"DELETE"|"PURGE"|"EXPORT"|"HISTORY","resource_section": "SUNDAY"|"SERIES"|"SEASONAL","site_page_kind": "BUILTIN"|"VIDEO","worship_day": "SUNDAY"|"DAWN"|"WEDNESDAY"|"FRIDAY"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "audit_action": ["INSERT", "UPDATE", "DELETE", "EXPORT"],"content_status": ["DRAFT", "PUBLISHED"],"date_source": ["EVENT", "UPLOAD"],"department_slug": ["INFANT", "KINDERGARTEN", "LOWER_ELEMENTARY", "ELEMENTARY", "MIDDLE", "HIGH", "YOUNG_ADULT", "ENGLISH"],"favicon_source": ["LOGO", "OWN"],"file_kind": ["IMAGE", "PDF", "HWP"],"hero_media_kind": ["PHOTO", "YOUTUBE"],"menu_area": ["ADMIN", "SITE"],"newcomer_intent": ["REGISTER", "INQUIRY"],"newcomer_status": ["NEW", "CONTACTED", "DONE"],"news_feed": ["ANNOUNCEMENTS", "GARDEN"],"notification_kind": ["NEWCOMER"],"pastor_role": ["LEAD", "EMERITUS"],"permission_action": ["READ", "CREATE", "UPDATE", "DELETE", "PURGE", "EXPORT", "HISTORY"],"resource_section": ["SUNDAY", "SERIES", "SEASONAL"],"site_page_kind": ["BUILTIN", "VIDEO"],"worship_day": ["SUNDAY", "DAWN", "WEDNESDAY", "FRIDAY"]
          }
        }
} as const
