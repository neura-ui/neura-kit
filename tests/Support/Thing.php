<?php

namespace Neura\Kit\Tests\Support;

use Illuminate\Database\Eloquent\Model;

/** A row of TableMarkupFixturesTest with a list in it, which a table's array column reads. */
class Thing extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected $casts = ['tags' => 'array'];
}
