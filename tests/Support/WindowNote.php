<?php

namespace Neura\Kit\Tests\Support;

use Illuminate\Database\Eloquent\Model;

/** What a window is about, in the database. */
class WindowNote extends Model
{
    public $timestamps = false;

    protected $table = 'window_notes';

    protected $guarded = [];
}
